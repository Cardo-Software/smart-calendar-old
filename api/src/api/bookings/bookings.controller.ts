import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import {
  CreateBookingDto,
  DayBookingsQuery,
  RangeBookingsQuery,
  RescheduleBookingDto,
  type BookingView,
} from './dto';
import { ChangeBookingStatusApi } from './services/change-booking-status';
import { CreateBookingApi } from './services/create-booking';
import { GetBookingApi } from './services/get-booking';
import { ListDayBookingsApi } from './services/list-day-bookings';
import { ListRangeBookingsApi } from './services/list-range-bookings';
import { RequestConfirmationApi } from './services/request-confirmation';
import { RescheduleBookingApi } from './services/reschedule-booking';

/** Agenda del negocio (mostrador). El portal del cliente vive en `/me`. */
@Controller('bookings')
@Roles('OWNER', 'STAFF')
export class BookingsController {
  constructor(
    private readonly listDayApi: ListDayBookingsApi,
    private readonly listRangeApi: ListRangeBookingsApi,
    private readonly getApi: GetBookingApi,
    private readonly createApi: CreateBookingApi,
    private readonly statusApi: ChangeBookingStatusApi,
    private readonly rescheduleApi: RescheduleBookingApi,
    private readonly requestConfirmationApi: RequestConfirmationApi,
  ) {}

  @Get()
  listDay(
    @CurrentActor() actor: RequestActor,
    @Query() query: DayBookingsQuery,
  ): Promise<BookingView[]> {
    return this.listDayApi.execute(actor, query);
  }

  /** Va antes de `:bookingId` para que "range" no se parsee como UUID. */
  @Get('range')
  listRange(
    @CurrentActor() actor: RequestActor,
    @Query() query: RangeBookingsQuery,
  ): Promise<BookingView[]> {
    return this.listRangeApi.execute(actor, query);
  }

  @Get(':bookingId')
  detail(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.getApi.execute({ businessId: actor.businessId }, bookingId);
  }

  @Post()
  create(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingView> {
    return this.createApi.execute({ businessId: actor.businessId }, dto);
  }

  @Patch(':bookingId/confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.statusApi.execute(
      { businessId: actor.businessId },
      bookingId,
      'confirm',
    );
  }

  @Patch(':bookingId/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.statusApi.execute(
      { businessId: actor.businessId },
      bookingId,
      'cancel',
    );
  }

  @Patch(':bookingId/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.statusApi.execute(
      { businessId: actor.businessId },
      bookingId,
      'complete',
    );
  }

  @Patch(':bookingId/no-show')
  @HttpCode(HttpStatus.OK)
  noShow(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.statusApi.execute(
      { businessId: actor.businessId },
      bookingId,
      'no-show',
    );
  }

  @Patch(':bookingId/reschedule')
  @HttpCode(HttpStatus.OK)
  reschedule(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: RescheduleBookingDto,
  ): Promise<BookingView> {
    return this.rescheduleApi.execute(
      { businessId: actor.businessId },
      bookingId,
      dto,
    );
  }

  /** Reenvía al cliente el correo con los enlaces de confirmar/cancelar. */
  @Post(':bookingId/request-confirmation')
  @HttpCode(HttpStatus.OK)
  requestConfirmation(
    @CurrentActor() actor: RequestActor,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingView> {
    return this.requestConfirmationApi.execute(actor, bookingId);
  }
}
