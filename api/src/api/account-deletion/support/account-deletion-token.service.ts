import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { ActorKind, parseDurationToSeconds } from '../../../providers/jwt';
import { BusinessRuleException, ErrorCode } from '../../common/exceptions';

/** Marca el token como "eliminar cuenta": ningún otro token sirve aquí. */
const DELETION_TOKEN_KIND = 'account-deletion';

export interface AccountDeletionSubject {
  /** Cliente (borra su cuenta) o dueño (borra su negocio entero). */
  kind: ActorKind;
  id: string;
  businessId: string;
  /** Hash vigente: si la contraseña cambia, el enlace deja de valer. */
  /** Null si entra sólo con el código: ponerse una invalida el enlace. */
  passwordHash: string | null;
}

export interface AccountDeletionClaims {
  kind: ActorKind;
  id: string;
  businessId: string;
  fingerprint: string;
}

interface RawClaims {
  sub: string;
  kind: ActorKind;
  businessId: string;
  pv: string;
  typ: string;
}

/**
 * Enlace del correo que confirma la baja. Un JWT firmado, corto y atado a la
 * contraseña vigente: tras borrar la cuenta (o cambiar la contraseña) la
 * huella ya no coincide y el mismo enlace no vuelve a servir.
 */
/** Huella de quien no tiene contraseña: ponerse una cambia la huella. */
const NO_PASSWORD = 'sin-contrasena';

@Injectable()
export class AccountDeletionTokenService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
    this.ttlSeconds = parseDurationToSeconds(
      config.get<string>('ACCOUNT_DELETION_TTL', '1h'),
      'ACCOUNT_DELETION_TTL',
    );
  }

  /** Vida del enlace, para decirlo en el correo. */
  get ttlMinutes(): number {
    return Math.round(this.ttlSeconds / 60);
  }

  async issue(subject: AccountDeletionSubject): Promise<string> {
    return this.jwt.signAsync(
      {
        sub: subject.id,
        kind: subject.kind,
        businessId: subject.businessId,
        pv: AccountDeletionTokenService.fingerprint(subject.passwordHash),
        typ: DELETION_TOKEN_KIND,
      },
      { secret: this.secret, expiresIn: this.ttlSeconds },
    );
  }

  async verify(token: string): Promise<AccountDeletionClaims> {
    let claims: RawClaims;

    try {
      claims = await this.jwt.verifyAsync<RawClaims>(token, {
        secret: this.secret,
      });
    } catch {
      throw AccountDeletionTokenService.invalid();
    }

    if (claims.typ !== DELETION_TOKEN_KIND) {
      throw AccountDeletionTokenService.invalid();
    }

    return {
      kind: claims.kind,
      id: claims.sub,
      businessId: claims.businessId,
      fingerprint: claims.pv,
    };
  }

  /** ¿El token se emitió con la contraseña que sigue vigente? */
  static matches(
    claims: AccountDeletionClaims,
    passwordHash: string | null,
  ): boolean {
    return (
      claims.fingerprint ===
      AccountDeletionTokenService.fingerprint(passwordHash)
    );
  }

  private static fingerprint(passwordHash: string | null): string {
    return createHash('sha256')
      .update(passwordHash ?? NO_PASSWORD)
      .digest('hex')
      .slice(0, 16);
  }

  static invalid(): BusinessRuleException {
    return new BusinessRuleException(
      ErrorCode.ACCOUNT_DELETION_INVALID,
      'Este enlace ya no es válido. Si aún quieres eliminar tu cuenta, pídelo de nuevo desde la app.',
    );
  }
}
