import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ClientEntity } from '../../../entities';
import { toClientRecord } from '../client.mapper';
import type { ClientRecord } from '../client.record';
import {
  GetClientByIdAdapterApi,
  GetClientByIdQuery,
} from './get-by-id.adapter.api';

@Injectable()
export class GetClientByIdAdapter extends GetClientByIdAdapterApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
  ) {
    super();
  }

  async execute({
    businessId,
    id,
  }: GetClientByIdQuery): Promise<ClientRecord | null> {
    const entity = await this.clients.findOne({
      where: { id, business_id: businessId },
    });

    return entity ? toClientRecord(entity) : null;
  }
}
