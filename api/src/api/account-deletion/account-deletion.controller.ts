import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';

import {
  CurrentActor,
  Public,
  Roles,
  type RequestActor,
} from '../authentication';
import { AuthRateLimit } from '../common/throttling';
import {
  ConfirmDeletionDto,
  DeletionPasswordDto,
  type DeletionRequestResult,
} from './dto/account-deletion.dto';
import {
  ConfirmBusinessDeletionApi,
  ConfirmClientDeletionApi,
  RequestBusinessDeletionApi,
  RequestClientDeletionApi,
} from './services';

/**
 * Eliminar la cuenta, en dos pasos: se pide con la contraseña desde la app
 * y se confirma con el enlace que llega por correo.
 *
 *   cliente  POST /me/delete-account → /n/<slug>/eliminar-cuenta →
 *            POST /public/:slug/auth/delete-account
 *   dueño    POST /business/delete-request → /eliminar-negocio →
 *            POST /auth/delete-business
 */
@Controller()
export class AccountDeletionController {
  constructor(
    private readonly requestClientApi: RequestClientDeletionApi,
    private readonly confirmClientApi: ConfirmClientDeletionApi,
    private readonly requestBusinessApi: RequestBusinessDeletionApi,
    private readonly confirmBusinessApi: ConfirmBusinessDeletionApi,
  ) {}

  @Roles('CLIENT')
  @AuthRateLimit()
  @Post('me/delete-account')
  @HttpCode(HttpStatus.OK)
  requestClientDeletion(
    @CurrentActor() actor: RequestActor,
    @Body() dto: DeletionPasswordDto,
  ): Promise<DeletionRequestResult> {
    return this.requestClientApi.execute(actor, dto);
  }

  @Public()
  @AuthRateLimit()
  @Post('public/:slug/auth/delete-account')
  @HttpCode(HttpStatus.NO_CONTENT)
  confirmClientDeletion(
    @Param('slug') slug: string,
    @Body() dto: ConfirmDeletionDto,
  ): Promise<void> {
    return this.confirmClientApi.execute({ ...dto, slug });
  }

  @Roles('OWNER')
  @AuthRateLimit()
  @Post('business/delete-request')
  @HttpCode(HttpStatus.OK)
  requestBusinessDeletion(
    @CurrentActor() actor: RequestActor,
    @Body() dto: DeletionPasswordDto,
  ): Promise<DeletionRequestResult> {
    return this.requestBusinessApi.execute(actor, dto);
  }

  @Public()
  @AuthRateLimit()
  @Post('auth/delete-business')
  @HttpCode(HttpStatus.NO_CONTENT)
  confirmBusinessDeletion(@Body() dto: ConfirmDeletionDto): Promise<void> {
    return this.confirmBusinessApi.execute(dto);
  }
}
