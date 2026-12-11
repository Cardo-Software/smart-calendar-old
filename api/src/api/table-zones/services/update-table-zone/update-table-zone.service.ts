import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import type { RequestActor } from '../../../authentication';
import {
  parseWeeklyHours,
  syncTableSchedules,
  weeklyHoursColumns,
} from '../../../resources/support/table-hours';
import { findOwnedZone } from '../../../resources/support/zone-lookup';
import { toTableZoneView, type TableZoneView } from '../../dto';
import {
  assertZoneNameFree,
  countTablesByZone,
} from '../../support/zone-tables';
import {
  UpdateTableZoneApi,
  UpdateTableZoneCommand,
} from './update-table-zone.api';

@Injectable()
export class UpdateTableZoneService extends UpdateTableZoneApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    zoneId: string,
    command: UpdateTableZoneCommand,
  ): Promise<TableZoneView> {
    const hours =
      command.hours === undefined
        ? undefined
        : command.hours && parseWeeklyHours(command.hours);

    return this.dataSource.transaction(async (manager) => {
      const zone = await findOwnedZone(manager, actor.businessId, zoneId);

      if (command.name !== undefined && command.name !== zone.name) {
        await assertZoneNameFree(
          manager,
          actor.businessId,
          command.name,
          zoneId,
        );
        zone.name = command.name;
      }

      if (hours !== undefined) {
        Object.assign(zone, weeklyHoursColumns(hours));
      }

      const saved = await manager.save(zone);

      if (hours !== undefined) {
        await syncTableSchedules(manager, actor.businessId);
      }

      const counts = await countTablesByZone(manager, actor.businessId);

      return toTableZoneView(saved, counts.get(saved.id) ?? 0);
    });
  }
}
