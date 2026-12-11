import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import type { RequestActor } from '../../../authentication';
import { toFloorPlanView, type FloorPlanView } from '../../dto';
import { loadFloorPlans } from '../../support/load-floor-plans';
import { ListFloorPlansApi } from './list-floor-plans.api';

@Injectable()
export class ListFloorPlansService extends ListFloorPlansApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(actor: RequestActor): Promise<FloorPlanView[]> {
    const canvases = await loadFloorPlans(
      this.dataSource.manager,
      actor.businessId,
    );

    return canvases.map(toFloorPlanView);
  }
}
