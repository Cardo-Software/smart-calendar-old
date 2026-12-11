import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  ResourceEntity,
  ResourcePortfolioItemEntity,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { ResourcesController } from './resources.controller';
import {
  ArchiveResourceProvider,
  CreateResourceProvider,
  GetPortfolioProvider,
  GetResourceProvider,
  ListResourcesProvider,
  ReplacePortfolioProvider,
  ReplaceResourceServicesProvider,
  ReplaceScheduleProvider,
  UpdateResourceProvider,
} from './services';

@Module({
  imports: [
    BusinessAdaptersModule,
    TypeOrmModule.forFeature([
      ResourceEntity,
      ResourceScheduleEntity,
      ResourceServiceEntity,
      ResourcePortfolioItemEntity,
      ServiceEntity,
    ]),
  ],
  controllers: [ResourcesController],
  providers: [
    ListResourcesProvider,
    GetResourceProvider,
    CreateResourceProvider,
    UpdateResourceProvider,
    ArchiveResourceProvider,
    ReplaceScheduleProvider,
    ReplaceResourceServicesProvider,
    GetPortfolioProvider,
    ReplacePortfolioProvider,
  ],
})
export class ResourcesModule {}
