import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { toClientRecord } from '../../../../domain/smart_calendar/adapters/client';
import {
  ClientEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { ActorKind } from '../../../../providers/jwt';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { OtpCodeService } from '../../otp';
import { SessionService } from '../../sessions';
import type { AuthSession } from '../../support/auth-session';
import { toClientSession } from '../../support/session.mapper';
import {
  VerifyClientOtpApi,
  VerifyClientOtpCommand,
} from './verify-client-otp.api';

@Injectable()
export class VerifyClientOtpService extends VerifyClientOtpApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly codes: OtpCodeService,
    private readonly sessions: SessionService,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute({
    slug,
    email,
    code,
  }: VerifyClientOtpCommand): Promise<AuthSession> {
    const business = await this.businesses.execute({ slug });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
        { slug },
      );
    }

    const client = await this.clients.findOne({
      where: { business_id: business.id, email, deleted_at: IsNull() },
    });

    // Correo sin ficha: la misma respuesta que un código erróneo.
    if (!client?.email) {
      throw OtpCodeService.invalid();
    }

    await this.codes.consume(
      { kind: ActorKind.CLIENT, id: client.id },
      OtpPurpose.SIGN_IN,
      client.email,
      code,
    );

    // Meter el código demuestra que el correo es suyo: confirma el correo y,
    // la primera vez, convierte la ficha en cuenta.
    const now = this.clock.now();
    client.email_verified_at ??= now;
    client.registered_at ??= now;
    await this.clients.update(
      { id: client.id },
      {
        email_verified_at: client.email_verified_at,
        registered_at: client.registered_at,
      },
    );

    const tokens = await this.sessions.start({
      id: client.id,
      kind: ActorKind.CLIENT,
      role: 'CLIENT',
      businessId: business.id,
    });

    return toClientSession(toClientRecord(client), business, tokens);
  }
}
