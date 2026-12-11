import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { BusinessEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { BusinessRuleException, ErrorCode } from '../../../common/exceptions';
import {
  findActiveTables,
  parseWeeklyHours,
  syncTableSchedules,
  weeklyHoursColumns,
} from '../../../resources/support/table-hours';
import { toOpeningHoursView, type OpeningHoursView } from '../../dto';
import {
  ReplaceOpeningHoursApi,
  ReplaceOpeningHoursCommand,
} from './replace-opening-hours.api';

@Injectable()
export class ReplaceOpeningHoursService extends ReplaceOpeningHoursApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    command: ReplaceOpeningHoursCommand,
  ): Promise<OpeningHoursView> {
    // Se comprueba aunque no abra ningún día: lo que se ve en pantalla es lo
    // que queda guardado la próxima vez que active uno.
    const hours = parseWeeklyHours(command);

    return this.dataSource.transaction(async (manager) => {
      const tables = await findActiveTables(manager, actor.businessId);

      if (tables.length === 0) {
        throw new BusinessRuleException(
          ErrorCode.OPENING_HOURS_NEED_TABLES,
          'Crea al menos una mesa: el horario se aplica a las mesas.',
        );
      }

      await manager.update(
        BusinessEntity,
        { id: actor.businessId },
        weeklyHoursColumns(hours),
      );
      // Las mesas de una zona con horario propio no cambian.
      await syncTableSchedules(manager, actor.businessId);

      return toOpeningHoursView(hours, tables.length);
    });
  }
}
