import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import {
  AuthOtpEntity,
  type OtpPurpose,
} from '../../../domain/smart_calendar/entities';
import { ClockService } from '../../../providers/clock';
import { type ActorKind, parseDurationToSeconds } from '../../../providers/jwt';
import { BusinessRuleException, ErrorCode } from '../../common/exceptions';

export const OTP_LENGTH = 6;
/** Al quinto fallo el código se anula: un millón de combinaciones no se
 *  adivinan en cinco intentos. */
export const OTP_MAX_ATTEMPTS = 5;

export interface OtpSubject {
  kind: ActorKind;
  id: string;
  businessId: string;
}

/**
 * Códigos de un solo uso de 6 dígitos. Sólo se guarda su HMAC: con la tabla
 * en la mano no se puede entrar. Cada código vale para un sujeto, un
 * propósito y el correo al que se mandó; pedir otro anula el anterior.
 *
 * Los errores son 422 y no 401: un 401 haría creer a las apps que la sesión
 * caducó (en el perfil, el cliente ya tiene sesión).
 */
@Injectable()
export class OtpCodeService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor(
    @InjectRepository(AuthOtpEntity)
    private readonly codes: Repository<AuthOtpEntity>,
    private readonly clock: ClockService,
    config: ConfigService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
    this.ttlSeconds = parseDurationToSeconds(
      config.get<string>('OTP_TTL', '10m'),
      'OTP_TTL',
    );
  }

  /** Vida del código, para decirlo en el correo. */
  get ttlMinutes(): number {
    return Math.max(1, Math.round(this.ttlSeconds / 60));
  }

  /** Genera y guarda un código nuevo; devuelve el código en claro para el correo. */
  async issue(
    subject: OtpSubject,
    purpose: OtpPurpose,
    email: string,
  ): Promise<string> {
    const now = this.clock.now();
    const code = randomInt(0, 10 ** OTP_LENGTH)
      .toString()
      .padStart(OTP_LENGTH, '0');

    // Sólo vale el último: el anterior deja de servir aunque no haya caducado.
    await this.codes.update(
      {
        subject_kind: subject.kind,
        subject_id: subject.id,
        purpose,
        consumed_at: IsNull(),
      },
      { consumed_at: now },
    );

    await this.codes.insert({
      business_id: subject.businessId,
      subject_kind: subject.kind,
      subject_id: subject.id,
      purpose,
      email,
      code_hash: this.hash(code),
      attempts: 0,
      expires_at: new Date(now.getTime() + this.ttlSeconds * 1000),
      consumed_at: null,
    });

    return code;
  }

  /**
   * Comprueba el código y lo gasta. Lanza si no hay código vigente para ese
   * correo, si caducó, si se agotaron los intentos o si no coincide.
   */
  async consume(
    subject: Pick<OtpSubject, 'kind' | 'id'>,
    purpose: OtpPurpose,
    email: string,
    code: string,
  ): Promise<void> {
    const now = this.clock.now();
    const row = await this.codes.findOne({
      where: {
        subject_kind: subject.kind,
        subject_id: subject.id,
        purpose,
        consumed_at: IsNull(),
      },
      order: { created_at: 'DESC' },
    });

    // Un código mandado a otro correo no confirma el actual.
    if (!row || row.email !== email) {
      throw OtpCodeService.invalid();
    }

    if (row.expires_at.getTime() <= now.getTime()) {
      throw OtpCodeService.expired();
    }

    if (!this.matches(code, row.code_hash)) {
      const attempts = row.attempts + 1;
      const exhausted = attempts >= OTP_MAX_ATTEMPTS;

      await this.codes.update(
        { id: row.id },
        { attempts, ...(exhausted ? { consumed_at: now } : {}) },
      );

      throw exhausted ? OtpCodeService.tooManyAttempts() : OtpCodeService.invalid();
    }

    // Condicionado a que siga vigente: dos peticiones a la vez con el mismo
    // código no abren dos sesiones.
    const result = await this.codes.update(
      { id: row.id, consumed_at: IsNull() },
      { consumed_at: now },
    );

    if (!result.affected) {
      throw OtpCodeService.invalid();
    }
  }

  private hash(code: string): string {
    return createHmac('sha256', this.secret).update(code).digest('hex');
  }

  private matches(code: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hash(code), 'hex');
    const expected = Buffer.from(expectedHash, 'hex');

    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  static invalid(): BusinessRuleException {
    return new BusinessRuleException(
      ErrorCode.OTP_INVALID,
      'El código no es correcto. Revísalo o pide uno nuevo.',
    );
  }

  static expired(): BusinessRuleException {
    return new BusinessRuleException(
      ErrorCode.OTP_EXPIRED,
      'El código caducó. Pide uno nuevo.',
    );
  }

  static tooManyAttempts(): BusinessRuleException {
    return new BusinessRuleException(
      ErrorCode.OTP_TOO_MANY_ATTEMPTS,
      'Demasiados intentos con este código. Pide uno nuevo.',
    );
  }
}
