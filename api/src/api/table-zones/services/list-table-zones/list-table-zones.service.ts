import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { TableZoneEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { toTableZoneView, type TableZoneView } from '../../dto';
import { countTablesByZone } from '../../support/zone-tables';
import { ListTableZonesApi } from './list-table-zones.api';

@Injectable()
export class ListTableZonesService extends ListTableZonesApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(actor: RequestActor): Promise<TableZoneView[]> {
    const manager = this.dataSource.manager;
    const [zones, counts] = await Promise.all([
      manager.find(TableZoneEntity, {
        where: { business_id: actor.businessId },
        order: { name: 'ASC' },
      }),
      countTablesByZone(manager, actor.businessId),
    ]);

    return zones.map((zone) => toTableZoneView(zone, counts.get(zone.id) ?? 0));
  }
}
