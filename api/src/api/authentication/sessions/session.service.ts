import { randomUUID } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Not, Repository } from 'typeorm';

import { AuthSessionEntity } from '../../../domain/smart_calendar/entities';
import { ClockService } from '../../../providers/clock';
import {
  TokenService,
  type ActorKind,
  type AuthTokens,
  type TokenClaims,
  type TokenSubject,
} from '../../../providers/jwt';
import { AuthenticationException, ErrorCode } from '../../common/exceptions';

/**
 * Cuánto vale el token de refresco anterior tras rotarlo. Cubre dos pestañas
 * o dos peticiones que refrescan a la vez con el mismo token: la segunda
 * recibe el vigente en lugar de tumbar la sesión.
 */
export const ROTATION_GRACE_MS = 30_000;

/** Las sesiones revocadas se guardan una semana por si hay que investigar. */
const REVOKED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/** Quién es el dueño de unas sesiones. */
export interface SessionOwner {
  kind: ActorKind;
  id: string;
}

/**
 * Sesiones revocables (tabla `auth_session`). Cada inicio de sesión es una
 * fila; el token de refresco lleva su id (`sid`) y el del token vigente
 * (`jti`). Rotar el token, cerrar la sesión o cambiar la contraseña la
 * actualizan, así que un token de refresco robado deja de servir.
 *
 * El token de acceso no consulta la tabla: tras revocar sigue valiendo hasta
 * que caduca (JWT_ACCESS_TTL, 15 min por defecto).
 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    @InjectRepository(AuthSessionEntity)
    private readonly sessions: Repository<AuthSessionEntity>,
    private readonly tokens: TokenService,
    private readonly clock: ClockService,
  ) {}

  /** Abre una sesión nueva: login, registro de cliente o correo verificado. */
  async start(subject: TokenSubject): Promise<AuthTokens> {
    const ids = { sessionId: randomUUID(), tokenId: randomUUID() };

    await this.sessions.insert({
      id: ids.sessionId,
      business_id: subject.businessId,
      subject_kind: subject.kind,
      subject_id: subject.id,
      token_id: ids.tokenId,
      previous_token_id: null,
      rotated_at: null,
      expires_at: this.expiresFrom(this.clock.now()),
      revoked_at: null,
    });

    return this.tokens.issue(subject, ids);
  }

  /**
   * Cambia el token de refresco presentado por uno nuevo. `subject` es la
   * identidad ya releída de la base, no la de los claims.
   *
   * Si llega un token que ya se rotó y no está en la gracia, alguien más lo
   * tiene: se revoca la sesión entera.
   */
  async rotate(
    claims: TokenClaims,
    subject: TokenSubject,
  ): Promise<AuthTokens> {
    const presented = claims.jti;
    const session = await this.sessions.findOne({ where: { id: claims.sid } });
    const now = this.clock.now();

    if (
      !presented ||
      !session ||
      session.revoked_at ||
      session.expires_at.getTime() <= now.getTime() ||
      session.subject_kind !== subject.kind ||
      session.subject_id !== subject.id
    ) {
      throw SessionService.invalid();
    }

    if (session.token_id !== presented) {
      return this.reissueWithinGrace(session, presented, subject, now);
    }

    const next = randomUUID();
    // El WHERE con el token presentado hace la rotación atómica: si otra
    // petición rotó antes, no se pisa y se trata como refresco simultáneo.
    const result = await this.sessions.update(
      { id: session.id, token_id: presented, revoked_at: IsNull() },
      {
        token_id: next,
        previous_token_id: presented,
        rotated_at: now,
        expires_at: this.expiresFrom(now),
      },
    );

    if (result.affected === 1) {
      return this.tokens.issue(subject, {
        sessionId: session.id,
        tokenId: next,
      });
    }

    const rotated = await this.sessions.findOne({ where: { id: session.id } });

    if (!rotated || rotated.revoked_at) {
      throw SessionService.invalid();
    }

    return this.reissueWithinGrace(rotated, presented, subject, now);
  }

  /** Cierra la sesión del token. Un token inválido no tiene nada que cerrar. */
  async end(refreshToken: string): Promise<void> {
    let claims: TokenClaims;

    try {
      claims = await this.tokens.verifyRefresh(refreshToken);
    } catch {
      return;
    }

    await this.sessions.update(
      { id: claims.sid, subject_id: claims.sub, revoked_at: IsNull() },
      { revoked_at: this.clock.now() },
    );
  }

  /**
   * Revoca todas las sesiones de una persona (contraseña restablecida), o
   * todas menos la actual (contraseña cambiada desde el perfil).
   */
  async revokeAll(
    owner: SessionOwner,
    options: { except?: string } = {},
  ): Promise<void> {
    await this.sessions.update(
      {
        subject_kind: owner.kind,
        subject_id: owner.id,
        revoked_at: IsNull(),
        ...(options.except ? { id: Not(options.except) } : {}),
      },
      { revoked_at: this.clock.now() },
    );
  }

  /** Borra lo que ya no puede servir: caducadas y revocadas hace días. */
  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async purge(): Promise<void> {
    const now = this.clock.now();
    const expired = await this.sessions.delete({ expires_at: LessThan(now) });
    const revoked = await this.sessions.delete({
      revoked_at: LessThan(new Date(now.getTime() - REVOKED_RETENTION_MS)),
    });
    const removed = (expired.affected ?? 0) + (revoked.affected ?? 0);

    if (removed > 0) {
      this.logger.log(`Sesiones viejas borradas: ${removed}.`);
    }
  }

  /**
   * El token presentado no es el vigente. Si es el anterior y la rotación
   * fue hace segundos, es un refresco simultáneo: se firma otro par con el
   * token vigente. Si no, es una reutilización y se revoca la sesión.
   */
  private async reissueWithinGrace(
    session: AuthSessionEntity,
    presented: string,
    subject: TokenSubject,
    now: Date,
  ): Promise<AuthTokens> {
    const withinGrace =
      session.previous_token_id === presented &&
      session.rotated_at !== null &&
      now.getTime() - session.rotated_at.getTime() <= ROTATION_GRACE_MS;

    if (withinGrace) {
      return this.tokens.issue(subject, {
        sessionId: session.id,
        tokenId: session.token_id,
      });
    }

    await this.sessions.update({ id: session.id }, { revoked_at: now });
    this.logger.warn(
      `Token de refresco reutilizado en la sesión ${session.id}: se revoca.`,
    );

    throw SessionService.invalid();
  }

  private expiresFrom(now: Date): Date {
    return new Date(now.getTime() + this.tokens.refreshTtlMs);
  }

  private static invalid(): AuthenticationException {
    return new AuthenticationException(
      ErrorCode.INVALID_TOKEN,
      'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
    );
  }
}
