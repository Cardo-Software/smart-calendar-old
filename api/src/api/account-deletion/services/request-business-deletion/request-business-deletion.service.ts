import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { AccountEntity } from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { MailService } from '../../../../providers/mail';
import { PasswordService } from '../../../../providers/password';
import type { RequestActor } from '../../../authentication';
import {
  AuthenticationException,
  BusinessRuleException,
  ErrorCode,
  InternalException,
} from '../../../common/exceptions';
import type { DeletionRequestResult } from '../../dto/account-deletion.dto';
import { buildAccountDeletionMail } from '../../support/account-deletion-mail';
import { AccountDeletionTokenService } from '../../support/account-deletion-token.service';
import {
  RequestBusinessDeletionApi,
  RequestBusinessDeletionCommand,
} from './request-business-deletion.api';

/**
 * Borrar un negocio se lleva a sus clientes y su historia: nunca se hace sin
 * el enlace del correo, aunque la contraseña sea correcta.
 */
@Injectable()
export class RequestBusinessDeletionService extends RequestBusinessDeletionApi {
  private readonly appUrl: string;

  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly passwords: PasswordService,
    private readonly deletionTokens: AccountDeletionTokenService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    super();
    this.appUrl = config.get<string>('APP_PUBLIC_URL', 'http://localhost:4200');
  }

  async execute(
    actor: RequestActor,
    { password }: RequestBusinessDeletionCommand,
  ): Promise<DeletionRequestResult> {
    const account = await this.accounts.findOne({
      where: { id: actor.id, business_id: actor.businessId },
    });
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!account || !business) {
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    // 422 y no 401: un 401 haría creer a las apps que la sesión caducó.
    if (!(await this.passwords.verifyIfSet(password, account.password_hash))) {
      throw new BusinessRuleException(
        ErrorCode.INVALID_CREDENTIALS,
        'La contraseña no es correcta.',
      );
    }

    const token = await this.deletionTokens.issue({
      kind: ActorKind.ACCOUNT,
      id: account.id,
      businessId: business.id,
      passwordHash: account.password_hash,
    });

    const sent = await this.mail.send(
      buildAccountDeletionMail({
        to: account.email,
        name: account.name,
        businessName: business.name,
        confirmUrl: `${this.appUrl}/eliminar-negocio?token=${token}`,
        ttlMinutes: this.deletionTokens.ttlMinutes,
        audience: 'OWNER',
      }),
    );

    if (!sent) {
      throw new InternalException(
        ErrorCode.MAIL_DELIVERY_FAILED,
        'No pudimos mandarte el correo para confirmar. Inténtalo de nuevo en unos minutos.',
      );
    }

    return { status: 'EMAIL_SENT', email: account.email };
  }
}
