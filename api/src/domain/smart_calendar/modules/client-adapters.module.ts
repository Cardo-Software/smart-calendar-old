import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  GetClientByIdProvider,
  GetClientCredentialsProvider,
} from '../adapters/client';
import { ClientEntity } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([ClientEntity])],
  providers: [GetClientByIdProvider, GetClientCredentialsProvider],
  exports: [GetClientByIdProvider, GetClientCredentialsProvider],
})
export class ClientAdaptersModule {}
