import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AccountEntity } from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { PasswordService } from '../../../../providers/password';
import type { RequestActor } from '../../../authentication';
import { SessionService } from '../../../authentication/sessions';
import {
  AuthenticationException,
  BusinessRuleException,
  ErrorCode,
  ValidationException,
} from '../../../common/exceptions';
import {
  ChangeAccountPasswordApi,
  ChangeAccountPasswordCommand,
} from './change-account-password.api';

/**
 * Quien entra sólo con el código pone la contraseña sin más: ya tiene
 * sesión. Quien ya tenía una demuestra que la conoce. Cambiarla cierra las
 * sesiones de los demás dispositivos; la de quien la cambia sigue abierta.
 */
@Injectable()
export class ChangeAccountPasswordService extends ChangeAccountPasswordApi {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    { currentPassword, newPassword }: ChangeAccountPasswordCommand,
  ): Promise<void> {
    const account = await this.accounts.findOne({
      where: { id: actor.id, business_id: actor.businessId },
      select: ['id', 'password_hash'],
    });

    if (!account) {
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    if (account.password_hash !== null && !currentPassword) {
      throw new ValidationException(
        ErrorCode.VALIDATION_FAILED,
        'Indica tu contraseña actual para cambiarla.',
        {
          fields: [
            { key: 'currentPassword', message: 'currentPassword is required' },
          ],
        },
      );
    }

    // 422 y no 401: un 401 haría creer a las apps que la sesión caducó.
    if (
      !(await this.passwords.verifyIfSet(currentPassword, account.password_hash))
    ) {
      throw new BusinessRuleException(
        ErrorCode.INVALID_CREDENTIALS,
        'La contraseña actual no es correcta.',
      );
    }

    await this.accounts.update(
      { id: account.id },
      { password_hash: await this.passwords.hash(newPassword) },
    );

    await this.sessions.revokeAll(
      { kind: ActorKind.ACCOUNT, id: account.id },
      { except: actor.sessionId },
    );
  }
}
