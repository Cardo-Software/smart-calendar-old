import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ResourceEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { toResourceDetailView, type ResourceDetailView } from '../../dto';
import {
  findOwnedResource,
  loadSchedule,
  loadServiceIds,
} from '../../support/resource-lookup';
import { loadZoneRefs } from '../../support/zone-lookup';
import { GetResourceApi } from './get-resource.api';

@Injectable()
export class GetResourceService extends GetResourceApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    resourceId: string,
  ): Promise<ResourceDetailView> {
    const manager = this.resources.manager;
    const resource = await findOwnedResource(
      manager,
      actor.businessId,
      resourceId,
    );
    const [schedule, serviceIds, zones] = await Promise.all([
      loadSchedule(manager, resource.id),
      loadServiceIds(manager, resource.id),
      loadZoneRefs(manager, actor.businessId),
    ]);
    const zone = resource.zone_id
      ? (zones.get(resource.zone_id) ?? null)
      : null;

    return toResourceDetailView(resource, zone, schedule, serviceIds);
  }
}
