import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { AccountEntity } from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { MailService } from '../../../../providers/mail';
import {
  ErrorCode,
  ResourceConflictException,
} from '../../../common/exceptions';
import type { EmailChangeResult } from '../../dto/account-email.dto';
import { buildEmailChangedNoticeMail } from '../../support/email-change-mail';
import { EmailChangeTokenService } from '../../support/email-change-token.service';
import {
  ConfirmEmailChangeApi,
  ConfirmEmailChangeCommand,
} from './confirm-email-change.api';

/**
 * Abrir el enlace prueba que el correo nuevo es de quien lo pidió: se cambia
 * y queda confirmado. No abre sesión; las que había siguen abiertas y se
 * entra con la misma contraseña. El correo anterior recibe un aviso.
 */
@Injectable()
export class ConfirmEmailChangeService extends ConfirmEmailChangeApi {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly changeTokens: EmailChangeTokenService,
    private readonly mail: MailService,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute({
    token,
  }: ConfirmEmailChangeCommand): Promise<EmailChangeResult> {
    const claims = await this.changeTokens.verify(token);
    const account = await this.accounts.findOne({
      where: { id: claims.accountId, business_id: claims.businessId },
    });

    // Tras cambiar la contraseña, un enlace viejo ya no mueve la cuenta.
    if (
      !account ||
      !EmailChangeTokenService.matches(claims, account.password_hash)
    ) {
      throw EmailChangeTokenService.invalid();
    }

    // Abrirlo otra vez no hace nada: el cambio ya está hecho.
    if (account.email === claims.email) {
      return { accountId: account.id, email: account.email };
    }

    if (
      await this.accounts.existsBy({ email: claims.email, id: Not(account.id) })
    ) {
      throw new ResourceConflictException(
        ErrorCode.ACCOUNT_EMAIL_TAKEN,
        'Mientras tanto otra cuenta empezó a usar ese correo. Pide el cambio con otro.',
        { email: claims.email },
      );
    }

    const previousEmail = account.email;

    await this.accounts.update(
      { id: account.id },
      { email: claims.email, email_verified_at: this.clock.now() },
    );

    const business = await this.businesses.execute({
      id: account.business_id,
    });

    // Si el aviso falla, el cambio ya está hecho: no se deshace por eso.
    await this.mail.send(
      buildEmailChangedNoticeMail({
        to: previousEmail,
        name: account.name,
        businessName: business?.name ?? 'tu negocio',
        newEmail: claims.email,
      }),
    );

    return { accountId: account.id, email: claims.email };
  }
}
