import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Sse,
  type MessageEvent,
} from '@nestjs/common';
import { map, type Observable } from 'rxjs';

import { Public } from '../authentication';
import {
  AvailabilityQueryDto,
  type AvailabilityView,
  type NextAvailableSlotView,
} from '../availability';
import type { PortfolioItemView } from '../resources/dto';
import {
  PublicFloorPlanQueryDto,
  TableSlotsQueryDto,
  type PublicBusinessView,
  type PublicFloorPlanView,
  type TableSlotsView,
} from './dto';
import { GetPublicAvailabilityApi } from './services/get-public-availability';
import { GetPublicBusinessApi } from './services/get-public-business';
import { GetPublicFloorPlanApi } from './services/get-public-floor-plan';
import { GetPublicNextAvailableApi } from './services/get-public-next-available';
import { GetPublicPortfolioApi } from './services/get-public-portfolio';
import { GetTableSlotsApi } from './services/get-table-slots';
import { WatchPublicBusinessApi } from './services/watch-public-business';
import { withHeartbeat } from './support/heartbeat';
import { RawResponse } from '../common';
import { AvailabilityRateLimit } from '../common/throttling';

/** Por debajo de lo que suelen aguantar callados un proxy o una red móvil. */
const HEARTBEAT_MS = 25_000;

const PING: MessageEvent = { type: 'ping', data: '' };

/**
 * Página pública de cada negocio (`/n/:slug` en la web). Todo es @Public():
 * un visitante puede mirar recursos, servicios y horarios sin cuenta; la
 * cuenta sólo hace falta para confirmar la reserva.
 */
@Controller('public/:slug')
export class PublicBusinessController {
  constructor(
    private readonly businessApi: GetPublicBusinessApi,
    private readonly portfolioApi: GetPublicPortfolioApi,
    private readonly availabilityApi: GetPublicAvailabilityApi,
    private readonly nextAvailableApi: GetPublicNextAvailableApi,
    private readonly watchApi: WatchPublicBusinessApi,
    private readonly tableSlotsApi: GetTableSlotsApi,
    private readonly floorPlanApi: GetPublicFloorPlanApi,
  ) {}

  @Public()
  @Get()
  business(@Param('slug') slug: string): Promise<PublicBusinessView> {
    return this.businessApi.execute(slug);
  }

  @Public()
  @Get('resources/:resourceId/portfolio')
  portfolio(
    @Param('slug') slug: string,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
  ): Promise<PortfolioItemView[]> {
    return this.portfolioApi.execute(slug, resourceId);
  }

  @Public()
  @AvailabilityRateLimit()
  @Get('resources/:resourceId/availability')
  availability(
    @Param('slug') slug: string,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Query() query: AvailabilityQueryDto,
  ): Promise<AvailabilityView> {
    return this.availabilityApi.execute(slug, resourceId, query);
  }

  @Public()
  @AvailabilityRateLimit()
  @Get('resources/:resourceId/next-available')
  nextAvailable(
    @Param('slug') slug: string,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Query('serviceId') serviceId?: string,
  ): Promise<NextAvailableSlotView | null> {
    return this.nextAvailableApi.execute(
      slug,
      resourceId,
      serviceId || undefined,
    );
  }

  /**
   * Restaurante con plano: horas en las que hay alguna mesa libre para el
   * grupo. La mesa se elige después, en `floor-plan`.
   */
  @Public()
  @AvailabilityRateLimit()
  @Get('table-slots')
  tableSlots(
    @Param('slug') slug: string,
    @Query() query: TableSlotsQueryDto,
  ): Promise<TableSlotsView> {
    return this.tableSlotsApi.execute(slug, query);
  }

  /** El plano a la hora elegida, con el estado de cada mesa. */
  @Public()
  @AvailabilityRateLimit()
  @Get('floor-plan')
  floorPlan(
    @Param('slug') slug: string,
    @Query() query: PublicFloorPlanQueryDto,
  ): Promise<PublicFloorPlanView> {
    return this.floorPlanApi.execute(slug, query);
  }

  /**
   * Server-Sent Events: la conexión se queda abierta y por ella llega un
   * evento `change` con el tema (`profile`, `resources`, `services` o
   * `bookings`) cada vez que el negocio cambia algo que el cliente ve. Sin
   * datos: la app vuelve a pedirlos por las rutas de siempre.
   *
   * Sin envelope: cada mensaje es un evento, no una respuesta JSON.
   */
  @Public()
  @RawResponse()
  @Sse('events')
  async events(@Param('slug') slug: string): Promise<Observable<MessageEvent>> {
    const changes = await this.watchApi.execute(slug);

    return withHeartbeat(
      changes.pipe(
        map((topic): MessageEvent => ({ type: 'change', data: { topic } })),
      ),
      HEARTBEAT_MS,
      PING,
    );
  }
}
