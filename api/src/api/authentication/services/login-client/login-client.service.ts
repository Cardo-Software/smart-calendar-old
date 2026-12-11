import { Injectable } from '@nestjs/common';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { GetClientCredentialsAdapterApi } from '../../../../domain/smart_calendar/adapters/client';
import { ActorKind } from '../../../../providers/jwt';
import { PasswordService } from '../../../../providers/password';
import {
  AuthenticationException,
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { SessionService } from '../../sessions';
import type { AuthSession } from '../../support/auth-session';
import { toClientSession } from '../../support/session.mapper';
import { LoginClientApi, LoginClientCommand } from './login-client.api';

@Injectable()
export class LoginClientService extends LoginClientApi {
  constructor(
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly clients: GetClientCredentialsAdapterApi,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {
    super();
  }

  async execute({
    slug,
    email,
    password,
  }: LoginClientCommand): Promise<AuthSession> {
    const business = await this.businesses.execute({ slug });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
        { slug },
      );
    }

    const client = await this.clients.execute({
      businessId: business.id,
      email,
    });

    // Sin ficha, ficha de mostrador o cliente que sólo entra con el código:
    // misma respuesta y mismo tiempo, para no revelar qué clientes existen.
    if (!client?.passwordHash || !client.hasAccess) {
      await this.passwords.verifyAgainstDummy(password);
      throw LoginClientService.invalidCredentials();
    }

    if (!(await this.passwords.verify(password, client.passwordHash))) {
      throw LoginClientService.invalidCredentials();
    }

    const tokens = await this.sessions.start({
      id: client.id,
      kind: ActorKind.CLIENT,
      role: 'CLIENT',
      businessId: business.id,
    });

    return toClientSession(client, business, tokens);
  }

  private static invalidCredentials(): AuthenticationException {
    return new AuthenticationException(
      ErrorCode.INVALID_CREDENTIALS,
      'Correo o contraseña incorrectos.',
    );
  }
}
