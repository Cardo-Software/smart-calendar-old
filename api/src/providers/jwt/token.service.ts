import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import {
  AuthenticationException,
  ErrorCode,
} from '../../api/common/exceptions';
import { parseDurationToSeconds } from './duration';
import {
  AuthTokens,
  SessionTokenIds,
  TokenClaims,
  TokenKind,
  TokenSubject,
} from './token.types';

/**
 * Emisión y verificación de JWT.
 *
 * Acceso y refresco usan secretos distintos: así un token de acceso robado no
 * sirve para renovar sesión, y el claim `typ` bloquea el intercambio incluso
 * si algún día compartieran secreto.
 */
@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.accessSecret = config.getOrThrow<string>('JWT_SECRET');
    this.refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.accessTtlSeconds = parseDurationToSeconds(
      config.get<string>('JWT_ACCESS_TTL', '15m'),
      'JWT_ACCESS_TTL',
    );
    this.refreshTtlSeconds = parseDurationToSeconds(
      config.get<string>('JWT_REFRESH_TTL', '7d'),
      'JWT_REFRESH_TTL',
    );
  }

  /** Vida del token de refresco: la sesión caduca con él. */
  get refreshTtlMs(): number {
    return this.refreshTtlSeconds * 1000;
  }

  /**
   * Firma el par de una sesión. Quien abre o rota la sesión (SessionService)
   * decide los ids; aquí sólo se firman.
   */
  async issue(
    subject: TokenSubject,
    session: SessionTokenIds,
  ): Promise<AuthTokens> {
    const base = {
      sub: subject.id,
      kind: subject.kind,
      role: subject.role,
      businessId: subject.businessId,
      sid: session.sessionId,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        { ...base, typ: TokenKind.ACCESS },
        { secret: this.accessSecret, expiresIn: this.accessTtlSeconds },
      ),
      this.jwt.signAsync(
        { ...base, typ: TokenKind.REFRESH, jti: session.tokenId },
        { secret: this.refreshSecret, expiresIn: this.refreshTtlSeconds },
      ),
    ]);

    return { accessToken, refreshToken, expiresIn: this.accessTtlSeconds };
  }

  async verifyAccess(token: string): Promise<TokenClaims> {
    return this.verify(token, this.accessSecret, TokenKind.ACCESS);
  }

  async verifyRefresh(token: string): Promise<TokenClaims> {
    return this.verify(token, this.refreshSecret, TokenKind.REFRESH);
  }

  private async verify(
    token: string,
    secret: string,
    expectedKind: TokenKind,
  ): Promise<TokenClaims> {
    let claims: TokenClaims;

    try {
      claims = await this.jwt.verifyAsync<TokenClaims>(token, { secret });
    } catch {
      // No distinguimos expirado de manipulado: el cliente reacciona igual.
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    // Un token sin sesión es anterior a las sesiones revocables (migración
    // 10): no se puede cerrar, así que tampoco se acepta.
    if (claims.typ !== expectedKind || !claims.sid) {
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    return claims;
  }
}
