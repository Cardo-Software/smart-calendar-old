import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  AccountAdaptersModule,
  BusinessAdaptersModule,
  ClientAdaptersModule,
} from '../../domain/smart_calendar/modules';
import {
  AccountEntity,
  BusinessEntity,
  ClientEntity,
} from '../../domain/smart_calendar/entities';
import { AuthController } from './auth.controller';
import { PublicAuthController } from './public-auth.controller';
import { OtpModule } from './otp';
import {
  EndSessionProvider,
  LoginAccountProvider,
  LoginClientProvider,
  RefreshSessionProvider,
  RegisterClientProvider,
  RequestAccountOtpProvider,
  RequestClientOtpProvider,
  SignupBusinessProvider,
  VerifyAccountOtpProvider,
  VerifyClientOtpProvider,
} from './services';
import { SessionsModule } from './sessions';

/**
 * Sesiones. Los guards (JwtGuard/RolesGuard) NO se registran aquí sino como
 * APP_GUARD en ApiModule; este módulo sólo expone los endpoints.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([AccountEntity, BusinessEntity, ClientEntity]),
    SessionsModule,
    OtpModule,
    AccountAdaptersModule,
    BusinessAdaptersModule,
    ClientAdaptersModule,
  ],
  controllers: [AuthController, PublicAuthController],
  providers: [
    SignupBusinessProvider,
    RegisterClientProvider,
    RequestAccountOtpProvider,
    RequestClientOtpProvider,
    VerifyAccountOtpProvider,
    VerifyClientOtpProvider,
    LoginAccountProvider,
    LoginClientProvider,
    RefreshSessionProvider,
    EndSessionProvider,
  ],
})
export class AuthenticationModule {}
