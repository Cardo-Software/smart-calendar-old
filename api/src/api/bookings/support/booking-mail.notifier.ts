import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  GetBusinessByIdAdapterApi,
  type BusinessRecord,
} from '../../../domain/smart_calendar/adapters/business';
import { MailService } from '../../../providers/mail';
import type { BookingView } from '../dto/booking.view';
import { BookingActionTokenService } from './booking-action-token.service';
import {
  buildBookingMail,
  type BookingMailActions,
  type BookingMailEvent,
} from './booking-mail.templates';
import { resourceLabelFor } from './resource-label';

/** Los únicos correos que piden respuesta, y por tanto llevan enlaces firmados. */
const ACTIONABLE_EVENTS: readonly BookingMailEvent[] = [
  'REMINDER',
  'CONFIRMATION_REQUEST',
];

/**
 * Notifica al cliente por correo cuando su reserva cambia, y le manda el
 * recordatorio previo con enlaces de acción.
 *
 * El email es opcional en la ficha (clientes de mostrador puede que no lo
 * tengan): sin destinatario simplemente no hay envío, no es un error. Un
 * correo que el cliente no ha confirmado tampoco recibe nada: podría ser de
 * otra persona.
 */
@Injectable()
export class BookingMailNotifier {
  /** Base pública de la API: los enlaces del correo la abren desde fuera. */
  readonly apiPublicUrl: string;
  private readonly appUrl: string;

  constructor(
    private readonly mail: MailService,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly actionTokens: BookingActionTokenService,
    config: ConfigService,
  ) {
    this.apiPublicUrl = config.get<string>(
      'API_PUBLIC_URL',
      'http://localhost:3000',
    );
    this.appUrl = config.get<string>('APP_PUBLIC_URL', 'http://localhost:4200');
  }

  /** Devuelve si el correo llegó a salir. Los avisos automáticos lo ignoran;
   *  el que dispara el negocio a mano lo usa para decir qué pasó. */
  async notify(
    event: BookingMailEvent,
    booking: BookingView,
    businessOrId: BusinessRecord | string,
  ): Promise<boolean> {
    if (!booking.client.email || !booking.client.emailVerified) {
      return false;
    }

    const business =
      typeof businessOrId === 'string'
        ? await this.businesses.execute({ id: businessOrId })
        : businessOrId;

    if (!business) {
      return false;
    }

    const { subject, html, text } = buildBookingMail(event, {
      booking,
      businessName: business.name,
      resourceLabel: resourceLabelFor(business.type),
      actions: ACTIONABLE_EVENTS.includes(event)
        ? await this.buildActions(booking, business.slug)
        : undefined,
    });

    return this.mail.send({ to: booking.client.email, subject, html, text });
  }

  /** Enlace de la lista de reservas del cliente en su negocio. */
  bookingsUrl(slug: string): string {
    return `${this.appUrl}/n/${slug}/mis-reservas`;
  }

  private async buildActions(
    booking: BookingView,
    slug: string,
  ): Promise<BookingMailActions> {
    const link = async (action: 'CONFIRM' | 'CANCEL') =>
      `${this.apiPublicUrl}/api/bookings/action?token=${await this.actionTokens.issue(booking.id, action)}`;

    return {
      // Confirmar una reserva ya confirmada no es una transición válida.
      confirm: booking.status === 'PENDING' ? await link('CONFIRM') : undefined,
      // Reagendar necesita elegir hueco: no cabe en un enlace de un clic.
      reschedule: this.bookingsUrl(slug),
      cancel: await link('CANCEL'),
    };
  }
}
