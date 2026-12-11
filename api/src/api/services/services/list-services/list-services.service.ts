import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { ServiceEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { toServiceView, type ServiceView } from '../../dto';
import { resourceIdsByService } from '../../support/resource-links';
import { ListServicesApi } from './list-services.api';

@Injectable()
export class ListServicesService extends ListServicesApi {
  constructor(
    @InjectRepository(ServiceEntity)
    private readonly services: Repository<ServiceEntity>,
  ) {
    super();
  }

  async execute(actor: RequestActor): Promise<ServiceView[]> {
    const rows = await this.services.find({
      where: { business_id: actor.businessId, archived_at: IsNull() },
      order: { name: 'ASC' },
    });

    const links = await resourceIdsByService(
      this.services.manager,
      rows.map((row) => row.id),
    );

    return rows.map((row) => toServiceView(row, links.get(row.id) ?? []));
  }
}
