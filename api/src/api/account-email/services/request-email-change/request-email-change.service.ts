import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { AccountEntity } from '../../../../domain/smart_calendar/entities';
import { MailService } from '../../../../providers/mail';
import { PasswordService } from '../../../../providers/password';
import type { RequestActor } from '../../../authentication';
import {
  AuthenticationException,
  BusinessRuleException,
  ErrorCode,
  InternalException,
  ResourceConflictException,
} from '../../../common/exceptions';
import type { EmailChangeRequestResult } from '../../dto/account-email.dto';
import { buildEmailChangeConfirmMail } from '../../support/email-change-mail';
import { EmailChangeTokenService } from '../../support/email-change-token.service';
import {
  RequestEmailChangeApi,
  RequestEmailChangeCommand,
} from './request-email-change.api';

/**
 * El correo de la cuenta es con el que se inicia sesión: no cambia aquí.
 * Sólo sale un enlace hacia el correo nuevo, y el cambio se hace al abrirlo,
 * así nadie se queda fuera por un correo mal escrito.
 */
@Injectable()
export class RequestEmailChangeService extends RequestEmailChangeApi {
  private readonly appUrl: string;

  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly passwords: PasswordService,
    private readonly changeTokens: EmailChangeTokenService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    super();
    this.appUrl = config.get<string>('APP_PUBLIC_URL', 'http://localhost:4200');
  }

  async execute(
    actor: RequestActor,
    { email, password }: RequestEmailChangeCommand,
  ): Promise<EmailChangeRequestResult> {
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

    if (email === account.email) {
      throw new BusinessRuleException(
        ErrorCode.ACCOUNT_EMAIL_UNCHANGED,
        'Ya inicias sesión con ese correo.',
      );
    }

    // Se mira ya para avisar a tiempo; al confirmar se vuelve a mirar.
    if (await this.accounts.existsBy({ email })) {
      throw new ResourceConflictException(
        ErrorCode.ACCOUNT_EMAIL_TAKEN,
        'Ya hay otra cuenta con ese correo.',
        { email },
      );
    }

    const token = await this.changeTokens.issue({
      accountId: account.id,
      businessId: business.id,
      email,
      passwordHash: account.password_hash,
    });

    const sent = await this.mail.send(
      buildEmailChangeConfirmMail({
        to: email,
        name: account.name,
        businessName: business.name,
        confirmUrl: `${this.appUrl}/cambiar-correo?token=${token}`,
        ttlHours: this.changeTokens.ttlHours,
      }),
    );

    if (!sent) {
      throw new InternalException(
        ErrorCode.MAIL_DELIVERY_FAILED,
        'No pudimos mandar el correo para confirmar. Revisa que esté bien escrito o inténtalo en unos minutos.',
      );
    }

    return { status: 'EMAIL_SENT', email };
  }
}
