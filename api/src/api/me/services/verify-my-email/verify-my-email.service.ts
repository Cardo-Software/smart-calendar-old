import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { toClientRecord } from '../../../../domain/smart_calendar/adapters/client';
import {
  ClientEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { ActorKind } from '../../../../providers/jwt';
import type { RequestActor } from '../../../authentication';
import { OtpCodeService } from '../../../authentication/otp';
import {
  AuthenticationException,
  ErrorCode,
} from '../../../common/exceptions';
import { toMyProfileView, type MyProfileView } from '../../dto';
import {
  VerifyMyEmailApi,
  VerifyMyEmailCommand,
} from './verify-my-email.api';

@Injectable()
export class VerifyMyEmailService extends VerifyMyEmailApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly codes: OtpCodeService,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    { code }: VerifyMyEmailCommand,
  ): Promise<MyProfileView> {
    const client = await this.clients.findOne({
      where: { id: actor.id, business_id: actor.businessId },
    });

    if (!client?.registered_at || client.deleted_at) {
      throw new AuthenticationException(
        ErrorCode.INVALID_TOKEN,
        'Tu sesión no es válida o ha expirado. Inicia sesión de nuevo.',
      );
    }

    // Ya confirmado (o sin correo): no hay código que pedir.
    if (!client.email || client.email_verified_at) {
      return toMyProfileView(toClientRecord(client));
    }

    // El código va atado al correo: uno mandado al anterior no sirve.
    await this.codes.consume(
      { kind: ActorKind.CLIENT, id: client.id },
      OtpPurpose.VERIFY_EMAIL,
      client.email,
      code,
    );

    client.email_verified_at = this.clock.now();
    await this.clients.update(
      { id: client.id },
      { email_verified_at: client.email_verified_at },
    );

    return toMyProfileView(toClientRecord(client));
  }
}
