import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ClientEntity } from '../../../../domain/smart_calendar/entities';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import type { LoyaltyCardView } from '../../dto';
import { loyaltyCards } from '../../support/loyalty-ledger';
import { ListLoyaltyCardsApi } from './list-loyalty-cards.api';

@Injectable()
export class ListLoyaltyCardsService extends ListLoyaltyCardsApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    businessId: string,
    clientId: string,
  ): Promise<LoyaltyCardView[]> {
    const manager = this.dataSource.manager;
    const exists = await manager.existsBy(ClientEntity, {
      id: clientId,
      business_id: businessId,
    });

    if (!exists) {
      throw new ResourceNotFoundException(
        ErrorCode.CLIENT_NOT_FOUND,
        'El cliente no existe.',
        { clientId },
      );
    }

    return loyaltyCards(manager, businessId, clientId);
  }
}
