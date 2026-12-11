import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  ClientEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import type { RequestActor } from '../../../authentication';
import { OtpSender } from '../../../authentication/otp';
import { ResendMyVerificationApi } from './resend-my-verification.api';

/**
 * Sin correo, o con el correo ya confirmado, no hay nada que mandar. Como
 * mucho un correo por minuto, igual que en el alta del dueño.
 */
@Injectable()
export class ResendMyVerificationService extends ResendMyVerificationApi {
  private readonly logger = new Logger(ResendMyVerificationService.name);

  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly otp: OtpSender,
  ) {
    super();
  }

  async execute(actor: RequestActor): Promise<void> {
    const client = await this.clients.findOne({
      where: { id: actor.id, business_id: actor.businessId },
    });

    if (!client?.email || client.email_verified_at) {
      return;
    }

    if (this.otp.isCoolingDown(client.email_verification_sent_at)) {
      this.logger.log(
        'Reenvío de verificación ignorado: se mandó hace menos de un minuto.',
      );
      return;
    }

    await this.otp.send(
      {
        kind: ActorKind.CLIENT,
        id: client.id,
        businessId: client.business_id,
        email: client.email,
        name: client.name,
      },
      OtpPurpose.VERIFY_EMAIL,
    );
  }
}
