import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  GetAccountByEmailProvider,
  GetAccountByIdProvider,
} from '../adapters/account';
import { AccountEntity } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([AccountEntity])],
  providers: [GetAccountByEmailProvider, GetAccountByIdProvider],
  exports: [GetAccountByEmailProvider, GetAccountByIdProvider],
})
export class AccountAdaptersModule {}
