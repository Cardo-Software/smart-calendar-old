import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  BookingEntity,
  ResourceEntity,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import {
  GetAvailabilityProvider,
  GetNextAvailableSlotProvider,
} from './services';

/**
 * Cálculo de disponibilidad. No tiene controlador propio: lo exponen
 * PublicBusinessModule (por slug) y lo consumen Bookings/Me al reservar.
 */
@Module({
  imports: [
    BusinessAdaptersModule,
    TypeOrmModule.forFeature([
      ResourceEntity,
      ServiceEntity,
      ResourceServiceEntity,
      ResourceScheduleEntity,
      BookingEntity,
    ]),
  ],
  providers: [GetAvailabilityProvider, GetNextAvailableSlotProvider],
  exports: [GetAvailabilityProvider, GetNextAvailableSlotProvider],
})
export class AvailabilityModule {}
