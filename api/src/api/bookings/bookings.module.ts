import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  AccountEntity,
  BookingEntity,
  ResourceEntity,
} from '../../domain/smart_calendar/entities';
import {
  BusinessAdaptersModule,
  ClientAdaptersModule,
  ReminderAdaptersModule,
} from '../../domain/smart_calendar/modules';
import { AvailabilityModule } from '../availability';
import { BookingActionController } from './booking-action.controller';
import { BookingsController } from './bookings.controller';
import {
  ChangeBookingStatusProvider,
  CreateBookingProvider,
  GetBookingProvider,
  ListClientBookingsProvider,
  ListDayBookingsProvider,
  ListRangeBookingsProvider,
  RequestConfirmationProvider,
  RescheduleBookingProvider,
  PreviewBookingActionProvider,
  ResolveBookingActionProvider,
  SendRemindersService,
} from './services';
import { BookingActionTokenService } from './support/booking-action-token.service';
import { BookingMailNotifier } from './support/booking-mail.notifier';
import { BookingWriter } from './support/booking-writer';
import { OwnerMailNotifier } from './support/owner-mail.notifier';

/**
 * Reservas desde mostrador + enlaces de correo + cron de recordatorios.
 * Exporta los casos de uso que el portal del cliente (MeModule) reutiliza
 * con un alcance restringido a sus propias reservas.
 */
@Module({
  imports: [
    BusinessAdaptersModule,
    ClientAdaptersModule,
    ReminderAdaptersModule,
    AvailabilityModule,
    TypeOrmModule.forFeature([AccountEntity, BookingEntity, ResourceEntity]),
  ],
  controllers: [BookingsController, BookingActionController],
  providers: [
    BookingWriter,
    BookingActionTokenService,
    BookingMailNotifier,
    OwnerMailNotifier,
    ListDayBookingsProvider,
    ListRangeBookingsProvider,
    ListClientBookingsProvider,
    GetBookingProvider,
    CreateBookingProvider,
    ChangeBookingStatusProvider,
    RescheduleBookingProvider,
    RequestConfirmationProvider,
    PreviewBookingActionProvider,
    ResolveBookingActionProvider,
    SendRemindersService,
  ],
  exports: [
    ListClientBookingsProvider,
    GetBookingProvider,
    CreateBookingProvider,
    ChangeBookingStatusProvider,
    RescheduleBookingProvider,
  ],
})
export class BookingsModule {}
