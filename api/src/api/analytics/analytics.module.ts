import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  BookingEntity,
  ResourceEntity,
  ResourceScheduleEntity,
  ServiceEntity,
  TableZoneEntity,
} from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { AnalyticsController } from './analytics.controller';
import { GetAnalyticsProvider } from './services/get-analytics';

@Module({
  imports: [
    BusinessAdaptersModule,
    TypeOrmModule.forFeature([
      BookingEntity,
      ResourceEntity,
      ResourceScheduleEntity,
      ServiceEntity,
      TableZoneEntity,
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [GetAnalyticsProvider],
})
export class AnalyticsModule {}
