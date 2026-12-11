import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';

import {
  CurrentActor,
  Public,
  Roles,
  type RequestActor,
} from '../authentication';
import { AuthRateLimit } from '../common/throttling';
import {
  ConfirmEmailChangeDto,
  RequestEmailChangeDto,
  type EmailChangeRequestResult,
  type EmailChangeResult,
} from './dto/account-email.dto';
import { ConfirmEmailChangeApi, RequestEmailChangeApi } from './services';

/**
 * Cambiar el correo con el que el dueño inicia sesión, en dos pasos: se pide
 * con la contraseña desde Mi negocio y se confirma con el enlace que llega
 * al correo nuevo. El correo de contacto del negocio es otro y se cambia
 * con el resto de sus datos.
 *
 *   POST /account/email-change → /cambiar-correo → POST /auth/confirm-email-change
 */
@Controller()
export class AccountEmailController {
  constructor(
    private readonly requestApi: RequestEmailChangeApi,
    private readonly confirmApi: ConfirmEmailChangeApi,
  ) {}

  @Roles('OWNER')
  @AuthRateLimit()
  @Post('account/email-change')
  @HttpCode(HttpStatus.OK)
  requestEmailChange(
    @CurrentActor() actor: RequestActor,
    @Body() dto: RequestEmailChangeDto,
  ): Promise<EmailChangeRequestResult> {
    return this.requestApi.execute(actor, dto);
  }

  @Public()
  @AuthRateLimit()
  @Post('auth/confirm-email-change')
  @HttpCode(HttpStatus.OK)
  confirmEmailChange(
    @Body() dto: ConfirmEmailChangeDto,
  ): Promise<EmailChangeResult> {
    return this.confirmApi.execute(dto);
  }
}
