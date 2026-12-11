import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  ResourceEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../domain/smart_calendar/entities';
import {
  ArchiveServiceProvider,
  CreateServiceProvider,
  ListServicesProvider,
  UpdateServiceProvider,
} from './services';
import { ServicesController } from './services.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ServiceEntity,
      ResourceEntity,
      ResourceServiceEntity,
    ]),
  ],
  controllers: [ServicesController],
  providers: [
    ListServicesProvider,
    CreateServiceProvider,
    UpdateServiceProvider,
    ArchiveServiceProvider,
  ],
})
export class ServicesModule {}
