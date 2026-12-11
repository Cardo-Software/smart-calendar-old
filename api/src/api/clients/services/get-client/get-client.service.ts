import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ClientEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import {
  bookingSelect,
  toBookingView,
  type BookingRawRow,
} from '../../../bookings/support/booking-select';
import { toClientView, type ClientDetailView } from '../../dto';
import { GetClientApi } from './get-client.api';

@Injectable()
export class GetClientService extends GetClientApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    clientId: string,
  ): Promise<ClientDetailView> {
    const client = await this.clients.findOne({
      where: { id: clientId, business_id: actor.businessId },
    });

    if (!client) {
      throw new ResourceNotFoundException(
        ErrorCode.CLIENT_NOT_FOUND,
        'El cliente no existe.',
        { clientId },
      );
    }

    const rows = await bookingSelect(this.clients.manager)
      .where('b.client_id = :clientId', { clientId })
      .andWhere('b.business_id = :businessId', { businessId: actor.businessId })
      .orderBy('b.starts_at', 'DESC')
      .getRawMany<BookingRawRow>();

    return { ...toClientView(client), bookings: rows.map(toBookingView) };
  }
}
