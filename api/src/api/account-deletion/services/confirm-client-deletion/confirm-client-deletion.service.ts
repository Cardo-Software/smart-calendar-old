import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { ClientEntity } from '../../../../domain/smart_calendar/entities';
import { ActorKind } from '../../../../providers/jwt';
import { AccountDeletionTokenService } from '../../support/account-deletion-token.service';
import { ClientEraser } from '../../support/client-eraser';
import {
  ConfirmClientDeletionApi,
  ConfirmClientDeletionCommand,
} from './confirm-client-deletion.api';

@Injectable()
export class ConfirmClientDeletionService extends ConfirmClientDeletionApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly deletionTokens: AccountDeletionTokenService,
    private readonly eraser: ClientEraser,
  ) {
    super();
  }

  async execute({ slug, token }: ConfirmClientDeletionCommand): Promise<void> {
    const claims = await this.deletionTokens.verify(token);
    const business = await this.businesses.execute({ slug });

    if (
      claims.kind !== ActorKind.CLIENT ||
      !business ||
      business.id !== claims.businessId
    ) {
      throw AccountDeletionTokenService.invalid();
    }

    const client = await this.clients.findOne({
      where: { id: claims.id, business_id: business.id },
      select: ['id', 'password_hash', 'deleted_at'],
    });

    // Borrada ya, o con otra contraseña desde que se pidió: el enlace no vale.
    if (
      !client ||
      client.deleted_at ||
      !AccountDeletionTokenService.matches(claims, client.password_hash)
    ) {
      throw AccountDeletionTokenService.invalid();
    }

    await this.eraser.erase({
      id: client.id,
      businessId: business.id,
      timezone: business.timezone,
    });
  }
}
