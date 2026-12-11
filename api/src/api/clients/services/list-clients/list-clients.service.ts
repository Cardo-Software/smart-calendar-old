import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';

import { ClientEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { Paginated } from '../../../common/envelope';
import {
  toClientView,
  type ClientView,
  type ListClientsQuery,
} from '../../dto';
import { ListClientsApi } from './list-clients.api';

@Injectable()
export class ListClientsService extends ListClientsApi {
  constructor(
    @InjectRepository(ClientEntity)
    private readonly clients: Repository<ClientEntity>,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    query: ListClientsQuery,
  ): Promise<Paginated<ClientView>> {
    const builder = this.clients
      .createQueryBuilder('c')
      .where('c.business_id = :businessId', { businessId: actor.businessId });

    if (query.search) {
      builder.andWhere(
        new Brackets((where) => {
          where
            .where('c.name LIKE :term', { term: `%${query.search}%` })
            .orWhere('c.phone LIKE :term')
            .orWhere('c.email LIKE :term');
        }),
      );
    }

    const [rows, total] = await builder
      .orderBy('c.name', 'ASC')
      .skip(query.offset)
      .take(query.limit)
      .getManyAndCount();

    return new Paginated(rows.map(toClientView), {
      total,
      limit: query.limit,
      offset: query.offset,
    });
  }
}
