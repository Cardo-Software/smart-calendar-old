import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  AccountEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { OtpSender } from '../../otp';
import {
  RequestAccountOtpApi,
  RequestAccountOtpCommand,
} from './request-account-otp.api';

/**
 * Un correo por minuto y cuenta, además del límite por IP: así nadie usa el
 * envío para llenar de correos el buzón de otra persona.
 */
@Injectable()
export class RequestAccountOtpService extends RequestAccountOtpApi {
  private readonly logger = new Logger(RequestAccountOtpService.name);

  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly sender: OtpSender,
  ) {
    super();
  }

  async execute({ email }: RequestAccountOtpCommand): Promise<void> {
    const account = await this.accounts.findOne({ where: { email } });

    // Misma respuesta en todos los casos: quien pide no sabe si acertó.
    if (!account) {
      return;
    }

    if (this.sender.isCoolingDown(account.email_verification_sent_at)) {
      this.logger.log('Código ignorado: se mandó otro hace menos de un minuto.');
      return;
    }

    await this.sender.send(
      {
        kind: ActorKind.ACCOUNT,
        id: account.id,
        businessId: account.business_id,
        email: account.email,
        name: account.name,
      },
      OtpPurpose.SIGN_IN,
    );
  }
}
