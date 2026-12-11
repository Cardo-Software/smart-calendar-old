import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { TableZoneEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import {
  parseWeeklyHours,
  weeklyHoursColumns,
} from '../../../resources/support/table-hours';
import { toTableZoneView, type TableZoneView } from '../../dto';
import { assertZoneNameFree } from '../../support/zone-tables';
import {
  CreateTableZoneApi,
  CreateTableZoneCommand,
} from './create-table-zone.api';

@Injectable()
export class CreateTableZoneService extends CreateTableZoneApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    command: CreateTableZoneCommand,
  ): Promise<TableZoneView> {
    const hours = command.hours ? parseWeeklyHours(command.hours) : null;

    return this.dataSource.transaction(async (manager) => {
      await assertZoneNameFree(manager, actor.businessId, command.name);

      // Una zona recién creada no tiene mesas: no hay horarios que copiar.
      const zone = await manager.save(
        manager.create(TableZoneEntity, {
          business_id: actor.businessId,
          name: command.name,
          ...weeklyHoursColumns(hours),
        }),
      );

      return toTableZoneView(zone, 0);
    });
  }
}
