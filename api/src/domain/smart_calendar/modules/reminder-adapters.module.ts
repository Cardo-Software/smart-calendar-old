import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  ReminderDispatchesProvider,
  ReminderTargetsProvider,
} from '../adapters/reminders';
import { BookingEntity } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([BookingEntity])],
  providers: [ReminderTargetsProvider, ReminderDispatchesProvider],
  exports: [ReminderTargetsProvider, ReminderDispatchesProvider],
})
export class ReminderAdaptersModule {}
