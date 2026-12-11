import { Injectable } from '@nestjs/common';

import { GetAccountByEmailAdapterApi } from '../../../../domain/smart_calendar/adapters/account';
import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { ActorKind } from '../../../../providers/jwt';
import { PasswordService } from '../../../../providers/password';
import {
  AuthenticationException,
  AuthorizationException,
  ErrorCode,
} from '../../../common/exceptions';
import { SessionService } from '../../sessions';
import type { AuthSession } from '../../support/auth-session';
import { toAccountSession } from '../../support/session.mapper';
import { LoginAccountApi, LoginAccountCommand } from './login-account.api';

@Injectable()
export class LoginAccountService extends LoginAccountApi {
  constructor(
    private readonly accounts: GetAccountByEmailAdapterApi,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {
    super();
  }

  async execute({
    email,
    password,
  }: LoginAccountCommand): Promise<AuthSession> {
    const account = await this.accounts.execute({ email });

    // Sin cuenta, o cuenta que sólo entra con el código: comparar contra un
    // hash señuelo iguala el tiempo de respuesta y evita que un atacante
    // deduzca qué correos existen.
    if (!account?.passwordHash) {
      await this.passwords.verifyAgainstDummy(password);
      throw LoginAccountService.invalidCredentials();
    }

    if (!(await this.passwords.verify(password, account.passwordHash))) {
      throw LoginAccountService.invalidCredentials();
    }

    // Sólo tras comprobar la contraseña: decirlo antes revelaría qué correos
    // tienen cuenta.
    if (!account.emailVerified) {
      throw new AuthorizationException(
        ErrorCode.EMAIL_NOT_VERIFIED,
        'Confirma tu correo para entrar: pide un código y escríbelo.',
        { email: account.email },
      );
    }

    const business = await this.businesses.execute({ id: account.businessId });

    if (!business) {
      throw LoginAccountService.invalidCredentials();
    }

    const tokens = await this.sessions.start({
      id: account.id,
      kind: ActorKind.ACCOUNT,
      role: account.role,
      businessId: account.businessId,
    });

    return toAccountSession(account, business, tokens);
  }

  /** Mismo mensaje para correo inexistente y contraseña errónea. */
  private static invalidCredentials(): AuthenticationException {
    return new AuthenticationException(
      ErrorCode.INVALID_CREDENTIALS,
      'Correo o contraseña incorrectos.',
    );
  }
}
