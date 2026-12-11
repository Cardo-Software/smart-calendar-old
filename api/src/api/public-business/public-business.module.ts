import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  ResourceEntity,
  ResourcePortfolioItemEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { AvailabilityModule } from '../availability';
import { PublicBusinessController } from './public-business.controller';
import {
  GetPublicAvailabilityProvider,
  GetPublicBusinessProvider,
  GetPublicFloorPlanProvider,
  GetPublicNextAvailableProvider,
  GetPublicPortfolioProvider,
  GetTableSlotsProvider,
  WatchPublicBusinessProvider,
} from './services';
import { TableAvailabilityReader } from './support/table-availability';

@Module({
  imports: [
    BusinessAdaptersModule,
    AvailabilityModule,
    TypeOrmModule.forFeature([
      ResourceEntity,
      ServiceEntity,
      ResourceServiceEntity,
      ResourcePortfolioItemEntity,
    ]),
  ],
  controllers: [PublicBusinessController],
  providers: [
    GetPublicBusinessProvider,
    GetPublicPortfolioProvider,
    GetPublicAvailabilityProvider,
    GetPublicNextAvailableProvider,
    WatchPublicBusinessProvider,
    TableAvailabilityReader,
    GetTableSlotsProvider,
    GetPublicFloorPlanProvider,
  ],
  // El asistente de reservas parte de lo mismo que ve el cliente en la página.
  exports: [GetPublicBusinessProvider],
})
export class PublicBusinessModule {}
