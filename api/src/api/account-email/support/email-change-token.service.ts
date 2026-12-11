import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { parseDurationToSeconds } from '../../../providers/jwt';
import { BusinessRuleException, ErrorCode } from '../../common/exceptions';

/** Marca el token como "cambiar el correo": ningún otro token sirve aquí. */
const EMAIL_CHANGE_TOKEN_KIND = 'account-email-change';

export interface EmailChangeSubject {
  accountId: string;
  businessId: string;
  /** El correo nuevo: viaja en el token, no se guarda en ninguna tabla. */
  email: string;
  /** Hash vigente: si la contraseña cambia, el enlace deja de valer. */
  /** Null si entra sólo con el código: ponerse una invalida el enlace. */
  passwordHash: string | null;
}

export interface EmailChangeClaims {
  accountId: string;
  businessId: string;
  email: string;
  fingerprint: string;
}

interface RawClaims {
  sub: string;
  businessId: string;
  email: string;
  pv: string;
  typ: string;
}

/**
 * Enlace que confirma el correo nuevo de una cuenta del negocio. Como el de
 * la baja, es un JWT firmado y atado a la contraseña vigente, sin tabla: el
 * correo no cambia hasta que alguien lo abre desde esa bandeja. Vive lo mismo
 * que el de verificar el correo al dar de alta el negocio.
 */
/** Huella de quien no tiene contraseña: ponerse una cambia la huella. */
const NO_PASSWORD = 'sin-contrasena';

@Injectable()
export class EmailChangeTokenService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
    this.ttlSeconds = parseDurationToSeconds(
      config.get<string>('EMAIL_VERIFICATION_TTL', '24h'),
      'EMAIL_VERIFICATION_TTL',
    );
  }

  /** Vida del enlace, para decirlo en el correo. */
  get ttlHours(): number {
    return Math.max(1, Math.round(this.ttlSeconds / 3600));
  }

  async issue(subject: EmailChangeSubject): Promise<string> {
    return this.jwt.signAsync(
      {
        sub: subject.accountId,
        businessId: subject.businessId,
        email: subject.email,
        pv: EmailChangeTokenService.fingerprint(subject.passwordHash),
        typ: EMAIL_CHANGE_TOKEN_KIND,
      },
      { secret: this.secret, expiresIn: this.ttlSeconds },
    );
  }

  async verify(token: string): Promise<EmailChangeClaims> {
    let claims: RawClaims;

    try {
      claims = await this.jwt.verifyAsync<RawClaims>(token, {
        secret: this.secret,
      });
    } catch {
      throw EmailChangeTokenService.invalid();
    }

    if (claims.typ !== EMAIL_CHANGE_TOKEN_KIND) {
      throw EmailChangeTokenService.invalid();
    }

    return {
      accountId: claims.sub,
      businessId: claims.businessId,
      email: claims.email,
      fingerprint: claims.pv,
    };
  }

  /** ¿El token se emitió con la contraseña que sigue vigente? */
  static matches(
    claims: EmailChangeClaims,
    passwordHash: string | null,
  ): boolean {
    return (
      claims.fingerprint === EmailChangeTokenService.fingerprint(passwordHash)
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
      ErrorCode.EMAIL_CHANGE_INVALID,
      'Este enlace ya no es válido. Si aún quieres cambiar tu correo, pídelo de nuevo desde Mi negocio.',
    );
  }
}
