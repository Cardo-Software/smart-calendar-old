import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  AccountEntity,
  AuthOtpEntity,
  BusinessEntity,
  ClientEntity,
} from '../../../domain/smart_calendar/entities';
import { OtpCodeService } from './otp-code.service';
import { OtpSender } from './otp.sender';

/**
 * Códigos por correo. Lo usan autenticación (alta y entrada de dueños y
 * clientes) y el perfil del cliente (confirmar un correo nuevo).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AccountEntity,
      AuthOtpEntity,
      BusinessEntity,
      ClientEntity,
    ]),
  ],
  providers: [OtpCodeService, OtpSender],
  exports: [OtpCodeService, OtpSender],
})
export class OtpModule {}
