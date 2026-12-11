import type { AccountRecord } from '../../../domain/smart_calendar/adapters/account';
import type { BusinessRecord } from '../../../domain/smart_calendar/adapters/business';
import type { ClientRecord } from '../../../domain/smart_calendar/adapters/client';
import { ActorKind, type AuthTokens } from '../../../providers/jwt';
import type { AuthSession, SessionBusiness } from './auth-session';

function toSessionBusiness(business: BusinessRecord): SessionBusiness {
  return {
    id: business.id,
    slug: business.slug,
    name: business.name,
    type: business.type,
    timezone: business.timezone,
  };
}

/** Sesión de una cuenta de negocio. Nunca recibe el hash. */
export function toAccountSession(
  account: AccountRecord,
  business: BusinessRecord,
  tokens: AuthTokens,
): AuthSession {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn: tokens.expiresIn,
    user: {
      id: account.id,
      kind: ActorKind.ACCOUNT,
      role: account.role,
      name: account.name,
      email: account.email,
      hasPassword: account.hasPassword,
    },
    business: toSessionBusiness(business),
  };
}

/** Sesión de un cliente dentro de su negocio. */
export function toClientSession(
  client: ClientRecord,
  business: BusinessRecord,
  tokens: AuthTokens,
): AuthSession {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn: tokens.expiresIn,
    user: {
      id: client.id,
      kind: ActorKind.CLIENT,
      role: 'CLIENT',
      name: client.name,
      email: client.email,
      hasPassword: client.hasPassword,
    },
    business: toSessionBusiness(business),
  };
}
