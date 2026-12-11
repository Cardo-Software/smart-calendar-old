import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';

import {
  LoginClientDto,
  RegisterClientDto,
  RequestOtpDto,
  VerifyOtpDto,
} from './dto';
import { LoginClientApi } from './services/login-client';
import {
  RegisterClientApi,
  type RegisterClientResult,
} from './services/register-client';
import { RequestClientOtpApi } from './services/request-client-otp';
import { VerifyClientOtpApi } from './services/verify-client-otp';
import { Public } from './public.decorator';
import type { AuthSession } from './support/auth-session';
import { AuthRateLimit } from '../common/throttling';

/**
 * Cuentas de cliente, que viven dentro de un negocio (ADR 0003). El tenant
 * viene en la URL para que nunca dependa del body.
 */
@Controller('public/:slug/auth')
export class PublicAuthController {
  constructor(
    private readonly registerApi: RegisterClientApi,
    private readonly requestOtpApi: RequestClientOtpApi,
    private readonly verifyOtpApi: VerifyClientOtpApi,
    private readonly loginApi: LoginClientApi,
  ) {}

  /** No abre sesión: manda un código al correo (`otp/verify`). */
  @Public()
  @AuthRateLimit()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(
    @Param('slug') slug: string,
    @Body() dto: RegisterClientDto,
  ): Promise<RegisterClientResult> {
    return this.registerApi.execute({ ...dto, slug });
  }

  /** Siempre 202: no revela si el cliente existe. */
  @Public()
  @AuthRateLimit()
  @Post('otp/request')
  @HttpCode(HttpStatus.ACCEPTED)
  requestOtp(
    @Param('slug') slug: string,
    @Body() dto: RequestOtpDto,
  ): Promise<void> {
    return this.requestOtpApi.execute({ ...dto, slug });
  }

  /** El código del correo: confirma el correo y abre sesión. */
  @Public()
  @AuthRateLimit()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  verifyOtp(
    @Param('slug') slug: string,
    @Body() dto: VerifyOtpDto,
  ): Promise<AuthSession> {
    return this.verifyOtpApi.execute({ ...dto, slug });
  }

  /** Entrar con contraseña, para quien se puso una desde dentro. */
  @Public()
  @AuthRateLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Param('slug') slug: string,
    @Body() dto: LoginClientDto,
  ): Promise<AuthSession> {
    return this.loginApi.execute({ ...dto, slug });
  }
}
