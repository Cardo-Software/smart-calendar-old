import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  BookingEntity,
  ClientEntity,
} from '../../domain/smart_calendar/entities';
import { ClientsController } from './clients.controller';
import { GetClientProvider, ListClientsProvider } from './services';

@Module({
  imports: [TypeOrmModule.forFeature([ClientEntity, BookingEntity])],
  controllers: [ClientsController],
  providers: [ListClientsProvider, GetClientProvider],
})
export class ClientsModule {}
