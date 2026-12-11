import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  AccountEntity,
  BusinessEntity,
  ClientEntity,
  type OtpPurpose,
} from '../../../domain/smart_calendar/entities';
import { ClockService } from '../../../providers/clock';
import { ActorKind } from '../../../providers/jwt';
import { MailService } from '../../../providers/mail';
import { buildOtpMail } from './otp-mail';
import { OtpCodeService } from './otp-code.service';

/** El envío se frena a uno por minuto y persona. */
export const OTP_COOLDOWN_MS = 60_000;

export interface OtpRecipient {
  /** Dueño (cuenta) o cliente: cambia el texto y la tabla. */
  kind: ActorKind;
  id: string;
  businessId: string;
  email: string;
  name: string;
}

/**
 * Manda el código por correo y apunta cuándo, para que el reenvío pueda
 * frenarse. El dueño lo recibe al dar de alta su negocio y al entrar; el
 * cliente, al registrarse, al entrar y al cambiar el correo de su perfil.
 */
@Injectable()
export class OtpSender {
  private readonly logger = new Logger(OtpSender.name);
  private readonly logCodes: boolean;

  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    @InjectRepository(BusinessEntity)
    private readonly businesses: Repository<BusinessEntity>,
    private readonly codes: OtpCodeService,
    private readonly mail: MailService,
    private readonly clock: ClockService,
    config: ConfigService,
  ) {
    this.logCodes = config.get<string>('NODE_ENV') !== 'production';
  }

  /** ¿Se mandó hace menos de un minuto? Entonces no se reenvía. */
  isCoolingDown(lastSent: Date | null): boolean {
    return (
      lastSent !== null &&
      this.clock.now().getTime() - lastSent.getTime() < OTP_COOLDOWN_MS
    );
  }

  async send(recipient: OtpRecipient, purpose: OtpPurpose): Promise<void> {
    const business = await this.businesses.findOne({
      where: { id: recipient.businessId },
      select: ['id', 'name'],
    });

    if (!business) {
      return;
    }

    const isOwner = recipient.kind === ActorKind.ACCOUNT;
    const code = await this.codes.issue(
      { kind: recipient.kind, id: recipient.id, businessId: business.id },
      purpose,
      recipient.email,
    );

    const sent = await this.mail.send(
      buildOtpMail({
        to: recipient.email,
        name: recipient.name,
        businessName: business.name,
        code,
        ttlMinutes: this.codes.ttlMinutes,
        audience: isOwner ? 'OWNER' : 'CLIENT',
        purpose,
      }),
    );

    const stamp = { email_verification_sent_at: this.clock.now() };

    if (isOwner) {
      await this.accounts.update({ id: recipient.id }, stamp);
    } else {
      await this.clients.update({ id: recipient.id }, stamp);
    }

    // Sin Resend configurado en desarrollo no habría forma de entrar: el
    // código se deja en el log. Nunca en producción.
    if (!sent && this.logCodes) {
      this.logger.warn(
        `Código para ${recipient.email} (sólo desarrollo): ${code}`,
      );
    }
  }
}
