import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  AccountEntity,
  OtpPurpose,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { ActorKind } from '../../../../providers/jwt';
import { OtpCodeService } from '../../otp';
import { SessionService } from '../../sessions';
import type { AuthSession } from '../../support/auth-session';
import { toAccountSession } from '../../support/session.mapper';
import {
  VerifyAccountOtpApi,
  VerifyAccountOtpCommand,
} from './verify-account-otp.api';

@Injectable()
export class VerifyAccountOtpService extends VerifyAccountOtpApi {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly codes: OtpCodeService,
    private readonly sessions: SessionService,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute({
    email,
    code,
  }: VerifyAccountOtpCommand): Promise<AuthSession> {
    const account = await this.accounts.findOne({ where: { email } });

    // Correo sin cuenta: la misma respuesta que un código erróneo.
    if (!account) {
      throw OtpCodeService.invalid();
    }

    await this.codes.consume(
      { kind: ActorKind.ACCOUNT, id: account.id },
      OtpPurpose.SIGN_IN,
      account.email,
      code,
    );

    const business = await this.businesses.execute({
      id: account.business_id,
    });

    if (!business) {
      throw OtpCodeService.invalid();
    }

    // Meter el código demuestra que el correo es suyo: es la verificación
    // del alta y vale también para una cuenta que nunca la terminó.
    if (!account.email_verified_at) {
      await this.accounts.update(
        { id: account.id },
        { email_verified_at: this.clock.now() },
      );
    }

    const tokens = await this.sessions.start({
      id: account.id,
      kind: ActorKind.ACCOUNT,
      role: account.role,
      businessId: account.business_id,
    });

    return toAccountSession(
      {
        id: account.id,
        businessId: account.business_id,
        email: account.email,
        name: account.name,
        role: account.role,
        hasPassword: account.password_hash !== null,
      },
      business,
      tokens,
    );
  }
}
