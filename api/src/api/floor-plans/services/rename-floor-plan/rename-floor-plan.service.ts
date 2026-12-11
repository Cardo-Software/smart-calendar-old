import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { BusinessEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { ErrorCode, ValidationException } from '../../../common/exceptions';
import { findOwnedZone } from '../../../resources/support/zone-lookup';
import { assertZoneNameFree } from '../../../table-zones/support/zone-tables';
import { toFloorPlanView, type FloorPlanView } from '../../dto';
import { MAIN_PLAN_ID } from '../../support/floor-plan-limits';
import { loadFloorPlans } from '../../support/load-floor-plans';
import { RenameFloorPlanApi } from './rename-floor-plan.api';

@Injectable()
export class RenameFloorPlanService extends RenameFloorPlanApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    planId: string,
    name: string | null,
  ): Promise<FloorPlanView> {
    await this.dataSource.transaction(async (manager) => {
      if (planId === MAIN_PLAN_ID) {
        await manager.update(
          BusinessEntity,
          { id: actor.businessId },
          { plan_name: name },
        );
        return;
      }

      const zone = await findOwnedZone(manager, actor.businessId, planId);

      if (!name) {
        throw new ValidationException(
          ErrorCode.VALIDATION_FAILED,
          'La zona necesita un nombre.',
          { planId },
        );
      }

      if (name !== zone.name) {
        await assertZoneNameFree(manager, actor.businessId, name, zone.id);
        zone.name = name;
        await manager.save(zone);
      }
    });

    const canvases = await loadFloorPlans(
      this.dataSource.manager,
      actor.businessId,
    );

    return toFloorPlanView(canvases.find((canvas) => canvas.id === planId)!);
  }
}
