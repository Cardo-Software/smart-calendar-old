import { Body, Controller, HttpCode, HttpStatus, Put } from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { AuthRateLimit } from '../common/throttling';
import { ChangeAccountPasswordDto } from './dto/account-password.dto';
import { ChangeAccountPasswordApi } from './services';

/**
 * La contraseña del dueño es opcional: entra con el código del correo y,
 * si quiere, se pone una desde Mi negocio para entrar también con ella.
 */
@Controller('account')
export class AccountPasswordController {
  constructor(private readonly changeApi: ChangeAccountPasswordApi) {}

  @Roles('OWNER')
  @AuthRateLimit()
  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  changePassword(
    @CurrentActor() actor: RequestActor,
    @Body() dto: ChangeAccountPasswordDto,
  ): Promise<void> {
    return this.changeApi.execute(actor, dto);
  }
}
