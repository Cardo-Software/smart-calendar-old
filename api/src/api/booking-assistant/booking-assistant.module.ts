import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ClientAssistantMessageEntity } from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { AvailabilityModule } from '../availability';
import { BookingsModule } from '../bookings';
import { PublicBusinessModule } from '../public-business';
import { BookingAssistantController } from './booking-assistant.controller';
import {
  AskBookingAssistantProvider,
  GetBookingAssistantProvider,
} from './services';

@Module({
  imports: [
    BusinessAdaptersModule,
    AvailabilityModule,
    BookingsModule,
    PublicBusinessModule,
    TypeOrmModule.forFeature([ClientAssistantMessageEntity]),
  ],
  controllers: [BookingAssistantController],
  providers: [AskBookingAssistantProvider, GetBookingAssistantProvider],
})
export class BookingAssistantModule {}
