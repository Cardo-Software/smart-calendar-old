/** Distingue un token de acceso de uno de refresco además del secreto. */
export const TokenKind = {
  ACCESS: 'access',
  REFRESH: 'refresh',
} as const;

export type TokenKind = (typeof TokenKind)[keyof typeof TokenKind];

/** Qué tabla respalda la identidad: cuenta de negocio o cliente. */
export const ActorKind = {
  ACCOUNT: 'ACCOUNT',
  CLIENT: 'CLIENT',
} as const;

export type ActorKind = (typeof ActorKind)[keyof typeof ActorKind];

/** Rol tal como lo evalúa RolesGuard. */
export type ActorRole = 'OWNER' | 'STAFF' | 'CLIENT';

/** Datos mínimos para emitir un par de tokens. */
export interface TokenSubject {
  /** Id de la cuenta o del cliente, según `kind`. */
  id: string;
  kind: ActorKind;
  role: ActorRole;
  /** Tenant. TODO token lo lleva (ADR 0002). */
  businessId: string;
}

/** Sesión (fila de `auth_session`) a la que pertenece un par de tokens. */
export interface SessionTokenIds {
  sessionId: string;
  /** Id del token de refresco vigente de esa sesión. */
  tokenId: string;
}

/** Identidad que los guards adjuntan a la petición. */
export interface TokenClaims extends Omit<TokenSubject, 'id'> {
  sub: string;
  typ: TokenKind;
  /** Sesión: ambos tokens la llevan, así se puede cerrar desde cualquiera. */
  sid: string;
  /** Sólo en el de refresco: qué token de la sesión es (rotación). */
  jti?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  /** Segundos de vida restantes del token de acceso. */
  expiresIn: number;
}
