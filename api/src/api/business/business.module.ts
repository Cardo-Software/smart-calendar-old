import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BusinessEntity } from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { BusinessController } from './business.controller';
import {
  GetBusinessProvider,
  GetOpeningHoursProvider,
  ReplaceOpeningHoursProvider,
  UpdateBusinessProvider,
} from './services';

@Module({
  imports: [BusinessAdaptersModule, TypeOrmModule.forFeature([BusinessEntity])],
  controllers: [BusinessController],
  providers: [
    GetBusinessProvider,
    UpdateBusinessProvider,
    GetOpeningHoursProvider,
    ReplaceOpeningHoursProvider,
  ],
})
export class BusinessModule {}
