import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { BusinessEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import {
  findActiveTables,
  readWeeklyHours,
} from '../../../resources/support/table-hours';
import { toOpeningHoursView, type OpeningHoursView } from '../../dto';
import { GetOpeningHoursApi } from './get-opening-hours.api';

@Injectable()
export class GetOpeningHoursService extends GetOpeningHoursApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(actor: RequestActor): Promise<OpeningHoursView> {
    const manager = this.dataSource.manager;
    const [business, tables] = await Promise.all([
      manager.findOne(BusinessEntity, { where: { id: actor.businessId } }),
      findActiveTables(manager, actor.businessId),
    ]);

    return toOpeningHoursView(
      business ? readWeeklyHours(business) : null,
      tables.length,
    );
  }
}
