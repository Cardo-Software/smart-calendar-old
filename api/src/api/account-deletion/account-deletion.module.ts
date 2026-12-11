import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  AccountEntity,
  ClientEntity,
} from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { SessionsModule } from '../authentication/sessions';
import { AccountDeletionController } from './account-deletion.controller';
import {
  ConfirmBusinessDeletionProvider,
  ConfirmClientDeletionProvider,
  RequestBusinessDeletionProvider,
  RequestClientDeletionProvider,
} from './services';
import { AccountDeletionTokenService } from './support/account-deletion-token.service';
import { BusinessEraser } from './support/business-eraser';
import { ClientEraser } from './support/client-eraser';

/** Bajas: la del cliente (anonimiza su ficha) y la del negocio entero. */
@Module({
  imports: [
    TypeOrmModule.forFeature([AccountEntity, ClientEntity]),
    BusinessAdaptersModule,
    SessionsModule,
  ],
  controllers: [AccountDeletionController],
  providers: [
    AccountDeletionTokenService,
    ClientEraser,
    BusinessEraser,
    RequestClientDeletionProvider,
    ConfirmClientDeletionProvider,
    RequestBusinessDeletionProvider,
    ConfirmBusinessDeletionProvider,
  ],
})
export class AccountDeletionModule {}
