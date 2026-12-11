import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BusinessEntity } from '../../domain/smart_calendar/entities';
import { HealthController } from './health.controller';

@Module({
  imports: [TypeOrmModule.forFeature([BusinessEntity])],
  controllers: [HealthController],
})
export class HealthModule {}
