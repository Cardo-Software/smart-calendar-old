import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  AccountEntity,
  AccountRole,
} from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { AccountDeletionTokenService } from '../../support/account-deletion-token.service';
import { BusinessEraser } from '../../support/business-eraser';
import {
  ConfirmBusinessDeletionApi,
  ConfirmBusinessDeletionCommand,
} from './confirm-business-deletion.api';

@Injectable()
export class ConfirmBusinessDeletionService extends ConfirmBusinessDeletionApi {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
    private readonly deletionTokens: AccountDeletionTokenService,
    private readonly eraser: BusinessEraser,
  ) {
    super();
  }

  async execute({ token }: ConfirmBusinessDeletionCommand): Promise<void> {
    const claims = await this.deletionTokens.verify(token);

    if (claims.kind !== ActorKind.ACCOUNT) {
      throw AccountDeletionTokenService.invalid();
    }

    const account = await this.accounts.findOne({
      where: { id: claims.id, business_id: claims.businessId },
      select: ['id', 'role', 'password_hash'],
    });

    // Sólo el dueño borra el negocio, y con la contraseña con la que lo pidió.
    if (
      !account ||
      account.role !== AccountRole.OWNER ||
      !AccountDeletionTokenService.matches(claims, account.password_hash)
    ) {
      throw AccountDeletionTokenService.invalid();
    }

    await this.eraser.erase(claims.businessId);
  }
}
