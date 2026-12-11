import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import {
  ResourceEntity,
  TableZoneEntity,
} from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { syncTableSchedules } from '../../../resources/support/table-hours';
import { NO_PLACEMENT } from '../../../resources/support/table-placement';
import { findOwnedZone } from '../../../resources/support/zone-lookup';
import { DeleteTableZoneApi } from './delete-table-zone.api';

@Injectable()
export class DeleteTableZoneService extends DeleteTableZoneApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(actor: RequestActor, zoneId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const zone = await findOwnedZone(manager, actor.businessId, zoneId);

      // La FK ya lo hace (ON DELETE SET NULL); aquí se dice explícito y así
      // la copia del horario se reescribe sobre el estado final. Las mesas
      // salen del plano: sus coordenadas eran del de la zona. Los elementos
      // fijos de la zona se van con ella (ON DELETE CASCADE).
      await manager.update(
        ResourceEntity,
        { business_id: actor.businessId, zone_id: zone.id },
        { zone_id: null, ...NO_PLACEMENT },
      );
      await manager.delete(TableZoneEntity, { id: zone.id });
      await syncTableSchedules(manager, actor.businessId);
    });
  }
}
