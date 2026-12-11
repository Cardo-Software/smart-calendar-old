import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  GetBusinessByIdProvider,
  GetBusinessBySlugProvider,
} from '../adapters/business';
import { BusinessEntity } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([BusinessEntity])],
  providers: [GetBusinessByIdProvider, GetBusinessBySlugProvider],
  exports: [GetBusinessByIdProvider, GetBusinessBySlugProvider],
})
export class BusinessAdaptersModule {}
