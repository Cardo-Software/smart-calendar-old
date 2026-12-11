import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ClientEntity } from '../../../entities';
import { toClientCredentialsRecord } from '../client.mapper';
import type { ClientCredentialsRecord } from '../client.record';
import {
  GetClientCredentialsAdapterApi,
  GetClientCredentialsQuery,
} from './get-credentials.adapter.api';

@Injectable()
export class GetClientCredentialsAdapter extends GetClientCredentialsAdapterApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
  ) {
    super();
  }

  async execute({
    businessId,
    email,
  }: GetClientCredentialsQuery): Promise<ClientCredentialsRecord | null> {
    const entity = await this.clients.findOne({
      where: { business_id: businessId, email },
    });

    return entity ? toClientCredentialsRecord(entity) : null;
  }
}
