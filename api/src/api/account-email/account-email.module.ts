import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AccountEntity } from '../../domain/smart_calendar/entities';
import { BusinessAdaptersModule } from '../../domain/smart_calendar/modules';
import { AccountEmailController } from './account-email.controller';
import {
  ConfirmEmailChangeProvider,
  RequestEmailChangeProvider,
} from './services';
import { EmailChangeTokenService } from './support/email-change-token.service';

/** El correo con el que el dueño inicia sesión: pedir el cambio y confirmarlo. */
@Module({
  imports: [TypeOrmModule.forFeature([AccountEntity]), BusinessAdaptersModule],
  controllers: [AccountEmailController],
  providers: [
    EmailChangeTokenService,
    RequestEmailChangeProvider,
    ConfirmEmailChangeProvider,
  ],
})
export class AccountEmailModule {}
