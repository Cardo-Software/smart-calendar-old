import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  BookingEntity,
  ClientEntity,
  ResourceEntity,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { DashboardController } from './dashboard.controller';
import { GetDashboardSummaryProvider } from './services/get-summary';

@Module({
  imports: [
    BusinessAdaptersModule,
    TypeOrmModule.forFeature([
      BookingEntity,
      ClientEntity,
      ResourceEntity,
      ResourceScheduleEntity,
      ResourceServiceEntity,
      ServiceEntity,
    ]),
  ],
  controllers: [DashboardController],
  providers: [GetDashboardSummaryProvider],
})
export class DashboardModule {}
