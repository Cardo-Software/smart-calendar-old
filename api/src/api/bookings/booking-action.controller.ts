import { Body, Controller, Get, Header, Post, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IsString, MinLength } from 'class-validator';

import { Public } from '../authentication';
import { RawResponse, ServerException } from '../common';
import { PreviewBookingActionApi } from './services/preview-action';
import { ResolveBookingActionApi } from './services/resolve-action';
import {
  buildActionPage,
  buildActionPromptPage,
} from './support/booking-action.page';

/** Cuerpo del formulario de la página de confirmación. */
export class BookingActionFormDto {
  @IsString()
  @MinLength(20)
  token!: string;
}

/**
 * Destino de los botones del recordatorio. Es @Public() porque el cliente
 * llega desde su correo sin sesión: la autorización la lleva el token.
 *
 * El GET sólo muestra la reserva y un botón; el cambio viaja por POST. Los
 * clientes de correo y antivirus abren los enlaces por su cuenta para
 * analizarlos, y un GET que cancelara dejaría reservas canceladas sin que el
 * cliente hubiera hecho nada.
 *
 * Devuelve HTML, no JSON, porque quien abre esto es un navegador. Por eso
 * atrapa los errores en vez de dejarlos subir al filtro global: un enlace
 * caducado debe explicarse en una página.
 */
@Controller('bookings/action')
export class BookingActionController {
  private readonly appUrl: string;
  private readonly apiUrl: string;

  constructor(
    private readonly previewApi: PreviewBookingActionApi,
    private readonly resolveApi: ResolveBookingActionApi,
    config: ConfigService,
  ) {
    this.appUrl = config.get<string>('APP_PUBLIC_URL', 'http://localhost:4200');
    this.apiUrl = config.get<string>('API_PUBLIC_URL', 'http://localhost:3000');
  }

  @Public()
  @RawResponse()
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async prompt(@Query('token') token?: string): Promise<string> {
    if (!token) {
      return this.incompleteLink();
    }

    try {
      const preview = await this.previewApi.execute(token);

      return buildActionPromptPage({
        action: preview.action,
        applicable: preview.applicable,
        token,
        postUrl: `${this.apiUrl}/api/bookings/action`,
        bookingsUrl: this.bookingsUrl(preview.businessSlug),
        businessName: preview.businessName,
        date: preview.booking.date,
        startTime: preview.booking.startTime,
        serviceName: preview.booking.service.name,
        resourceName: preview.booking.resource.name,
        status: preview.booking.status,
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  @Public()
  @RawResponse()
  @Post()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  async resolve(@Body() body: BookingActionFormDto): Promise<string> {
    try {
      const { booking, businessSlug } = await this.resolveApi.execute(
        body.token,
      );
      const confirmed = booking.status === 'CONFIRMED';

      return buildActionPage({
        ok: true,
        title: confirmed ? '¡Reserva confirmada!' : 'Reserva cancelada',
        message: confirmed
          ? `Te esperamos el ${booking.date} a las ${booking.startTime}.`
          : 'Liberamos el horario. Puedes reservar de nuevo cuando quieras.',
        bookingsUrl: this.bookingsUrl(businessSlug),
      });
    } catch (error) {
      return this.failure(error);
    }
  }

  private bookingsUrl(slug: string): string {
    return `${this.appUrl}/n/${slug}/mis-reservas`;
  }

  private incompleteLink(): string {
    return buildActionPage({
      ok: false,
      title: 'Enlace incompleto',
      message: 'Abre el enlace tal cual viene en el correo.',
      bookingsUrl: this.appUrl,
    });
  }

  private failure(error: unknown): string {
    return buildActionPage({
      ok: false,
      title: 'No pudimos aplicar el cambio',
      message:
        error instanceof ServerException
          ? error.message
          : 'Inténtalo desde tu cuenta o contacta al negocio.',
      bookingsUrl: this.appUrl,
    });
  }
}
