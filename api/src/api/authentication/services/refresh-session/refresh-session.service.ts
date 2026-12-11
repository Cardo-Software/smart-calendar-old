import { Injectable } from '@nestjs/common';

import { GetAccountByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/account';
import {
  GetBusinessByIdAdapterApi,
  type BusinessRecord,
} from '../../../../domain/smart_calendar/adapters/business';
import { GetClientByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/client';
import {
  ActorKind,
  TokenService,
  type TokenClaims,
} from '../../../../providers/jwt';
import { AuthenticationException, ErrorCode } from '../../../common/exceptions';
import { SessionService } from '../../sessions';
import type { AuthSession } from '../../support/auth-session';
import {
  toAccountSession,
  toClientSession,
} from '../../support/session.mapper';
import {
  RefreshSessionApi,
  RefreshSessionCommand,
} from './refresh-session.api';

@Injectable()
export class RefreshSessionService extends RefreshSessionApi {
  constructor(
    private readonly accounts: GetAccountByIdAdapterApi,
    private readonly clients: GetClientByIdAdapterApi,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
  ) {
    super();
  }

  async execute({ refreshToken }: RefreshSessionCommand): Promise<AuthSession> {
    const claims = await this.tokens.verifyRefresh(refreshToken);

    // Releemos la identidad en lugar de confiar en los claims: si la cuenta
    // fue dada de baja o cambió de rol, el refresco deja de servir. Después
    // la sesión decide si el token sigue vigente (revocada, rotada, robada).
    const business = await this.businesses.execute({ id: claims.businessId });

    if (!business) {
      throw RefreshSessionService.invalidToken();
    }

    return claims.kind === ActorKind.ACCOUNT
      ? this.refreshAccount(claims, business)
      : this.refreshClient(claims, business);
  }

  private async refreshAccount(
    claims: TokenClaims,
    business: BusinessRecord,
  ): Promise<AuthSession> {
    const account = await this.accounts.execute({ id: claims.sub });

    if (!account || account.businessId !== business.id) {
      throw RefreshSessionService.invalidToken();
    }

    const issued = await this.sessions.rotate(claims, {
      id: account.id,
      kind: ActorKind.ACCOUNT,
      role: account.role,
      businessId: account.businessId,
    });

    return toAccountSession(account, business, issued);
  }

  private async refreshClient(
    claims: TokenClaims,
    business: BusinessRecord,
  ): Promise<AuthSession> {
    const client = await this.clients.execute({
      businessId: business.id,
      id: claims.sub,
    });

    if (!client?.hasAccess) {
      throw RefreshSessionService.invalidToken();
    }

    const issued = await this.sessions.rotate(claims, {
      id: client.id,
      kind: ActorKind.CLIENT,
      role: 'CLIENT',
      businessId: business.id,
    });

    return toClientSession(client, business, issued);
  }

  private static invalidToken(): AuthenticationException {
    return new AuthenticationException(
      ErrorCode.INVALID_TOKEN,
      'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
    );
  }
}
