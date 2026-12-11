import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { ResourceEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { toResourceView, type ResourceView } from '../../dto';
import { loadZoneRefs } from '../../support/zone-lookup';
import { ListResourcesApi } from './list-resources.api';

@Injectable()
export class ListResourcesService extends ListResourcesApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
  ) {
    super();
  }

  async execute(actor: RequestActor): Promise<ResourceView[]> {
    const [rows, zones] = await Promise.all([
      this.resources.find({
        where: { business_id: actor.businessId, archived_at: IsNull() },
        order: { name: 'ASC' },
      }),
      loadZoneRefs(this.resources.manager, actor.businessId),
    ]);

    return rows.map((row) =>
      toResourceView(
        row,
        row.zone_id ? (zones.get(row.zone_id) ?? null) : null,
      ),
    );
  }
}
