import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';

import {
  LoginAccountDto,
  RefreshSessionDto,
  RequestOtpDto,
  SignupBusinessDto,
  VerifyOtpDto,
} from './dto';
import { EndSessionApi } from './services/end-session';
import { LoginAccountApi } from './services/login-account';
import { RefreshSessionApi } from './services/refresh-session';
import { RequestAccountOtpApi } from './services/request-account-otp';
import {
  SignupBusinessApi,
  type SignupBusinessResult,
} from './services/signup-business';
import { VerifyAccountOtpApi } from './services/verify-account-otp';
import { Public } from './public.decorator';
import type { AuthSession } from './support/auth-session';
import { AuthRateLimit, RefreshRateLimit } from '../common/throttling';

/** Sesiones de las cuentas que administran un negocio. */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly signupApi: SignupBusinessApi,
    private readonly requestOtpApi: RequestAccountOtpApi,
    private readonly verifyOtpApi: VerifyAccountOtpApi,
    private readonly loginApi: LoginAccountApi,
    private readonly refreshApi: RefreshSessionApi,
    private readonly endSessionApi: EndSessionApi,
  ) {}

  /**
   * Onboarding: negocio + dueño. No abre sesión: manda un código al correo y
   * la sesión empieza al meterlo (`otp/verify`).
   */
  @Public()
  @AuthRateLimit()
  @Post('signup-business')
  @HttpCode(HttpStatus.CREATED)
  signupBusiness(
    @Body() dto: SignupBusinessDto,
  ): Promise<SignupBusinessResult> {
    return this.signupApi.execute(dto);
  }

  /** Siempre 202: no revela si el correo tiene cuenta. */
  @Public()
  @AuthRateLimit()
  @Post('otp/request')
  @HttpCode(HttpStatus.ACCEPTED)
  requestOtp(@Body() dto: RequestOtpDto): Promise<void> {
    return this.requestOtpApi.execute(dto);
  }

  /** El código del correo: confirma el correo y abre sesión. */
  @Public()
  @AuthRateLimit()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  verifyOtp(@Body() dto: VerifyOtpDto): Promise<AuthSession> {
    return this.verifyOtpApi.execute(dto);
  }

  /** Entrar con contraseña, para quien se puso una desde dentro. */
  @Public()
  @AuthRateLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginAccountDto): Promise<AuthSession> {
    return this.loginApi.execute(dto);
  }

  /** Sirve tanto a cuentas como a clientes: el token dice de quién es. */
  @Public()
  @RefreshRateLimit()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshSessionDto): Promise<AuthSession> {
    return this.refreshApi.execute(dto);
  }

  /**
   * Cierra la sesión del token de refresco, de una cuenta o de un cliente.
   * Siempre 204: un token que ya no vale no tiene nada que cerrar.
   */
  @Public()
  @RefreshRateLimit()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Body() dto: RefreshSessionDto): Promise<void> {
    return this.endSessionApi.execute(dto);
  }
}
