import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AccountEntity } from '../../domain/smart_calendar/entities';
import { SessionsModule } from '../authentication/sessions';
import { AccountPasswordController } from './account-password.controller';
import { ChangeAccountPasswordProvider } from './services';

/** Poner o cambiar la contraseña opcional del dueño. */
@Module({
  imports: [TypeOrmModule.forFeature([AccountEntity]), SessionsModule],
  controllers: [AccountPasswordController],
  providers: [ChangeAccountPasswordProvider],
})
export class AccountPasswordModule {}
