import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { parseDurationToSeconds } from '../../../providers/jwt';
import { AuthenticationException, ErrorCode } from '../../common/exceptions';

export type BookingAction = 'CONFIRM' | 'CANCEL';

/** Marca el token como "enlace de correo": un token de acceso robado no
 *  sirve para actuar sobre reservas aunque compartan secreto. */
const ACTION_TOKEN_KIND = 'booking-action';

interface ActionClaims {
  sub: string;
  act: BookingAction;
  typ: string;
}

/**
 * Firma y verifica los enlaces de un clic que van en el recordatorio.
 *
 * El cliente actúa sin iniciar sesión, así que el token ES la credencial: va
 * atado a una reserva y a una acción concretas, y caduca.
 */
@Injectable()
export class BookingActionTokenService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
    this.ttlSeconds = parseDurationToSeconds(
      config.get<string>('BOOKING_ACTION_TTL', '3d'),
      'BOOKING_ACTION_TTL',
    );
  }

  async issue(bookingId: string, action: BookingAction): Promise<string> {
    return this.jwt.signAsync(
      { sub: bookingId, act: action, typ: ACTION_TOKEN_KIND },
      { secret: this.secret, expiresIn: this.ttlSeconds },
    );
  }

  async verify(
    token: string,
  ): Promise<{ bookingId: string; action: BookingAction }> {
    let claims: ActionClaims;

    try {
      claims = await this.jwt.verifyAsync<ActionClaims>(token, {
        secret: this.secret,
      });
    } catch {
      throw BookingActionTokenService.invalid();
    }

    if (claims.typ !== ACTION_TOKEN_KIND) {
      throw BookingActionTokenService.invalid();
    }

    return { bookingId: claims.sub, action: claims.act };
  }

  private static invalid(): AuthenticationException {
    return new AuthenticationException(
      ErrorCode.INVALID_ACTION_TOKEN,
      'Este enlace ya no es válido. Entra a tu cuenta para gestionar la reserva.',
    );
  }
}
