import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ResourceServiceEntity } from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import type { RequestActor } from '../../../authentication';
import { findOwnedResource } from '../../support/resource-lookup';
import { NO_PLACEMENT } from '../../support/table-placement';
import { ArchiveResourceApi } from './archive-resource.api';

@Injectable()
export class ArchiveResourceService extends ArchiveResourceApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(actor: RequestActor, resourceId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const resource = await findOwnedResource(
        manager,
        actor.businessId,
        resourceId,
      );

      resource.archived_at = this.clock.now();
      // Deja de estar en el plano; su lugar queda libre para otra mesa.
      Object.assign(resource, NO_PLACEMENT);
      await manager.save(resource);
      await manager.delete(ResourceServiceEntity, { resource_id: resourceId });
    });
  }
}
