import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull } from 'typeorm';

import {
  BusinessEntity,
  FloorElementEntity,
  ResourceEntity,
  ResourceKind,
  TableZoneEntity,
} from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { ErrorCode, ValidationException } from '../../../common/exceptions';
import { NO_PLACEMENT } from '../../../resources/support/table-placement';
import { findOwnedZone } from '../../../resources/support/zone-lookup';
import {
  toFloorPlanView,
  type FloorPlanView,
  type ReplaceFloorPlanDto,
} from '../../dto';
import { MAIN_PLAN_ID } from '../../support/floor-plan-limits';
import { assertFloorPlanShape } from '../../support/floor-plan-rules';
import { loadFloorPlans } from '../../support/load-floor-plans';
import { ReplaceFloorPlanApi } from './replace-floor-plan.api';

@Injectable()
export class ReplaceFloorPlanService extends ReplaceFloorPlanApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    planId: string,
    plan: ReplaceFloorPlanDto,
  ): Promise<FloorPlanView> {
    const businessId = actor.businessId;

    // Lo que no necesita la base se revisa antes de abrir la transacción.
    assertFloorPlanShape(plan);

    await this.dataSource.transaction(async (manager) => {
      const zoneId = await this.resolveZoneId(manager, businessId, planId);

      const tables = await manager.find(ResourceEntity, {
        where: {
          business_id: businessId,
          kind: ResourceKind.TABLE,
          archived_at: IsNull(),
          zone_id: zoneId ?? IsNull(),
        },
      });
      const ownIds = new Set(tables.map((table) => table.id));

      for (const placed of plan.tables) {
        if (!ownIds.has(placed.id)) {
          throw new ValidationException(
            ErrorCode.FLOOR_PLAN_TABLE_NOT_IN_PLAN,
            'Esa mesa no es de este plano.',
            { tableId: placed.id, planId },
          );
        }
      }

      const placements = new Map(plan.tables.map((table) => [table.id, table]));

      for (const table of tables) {
        const placed = placements.get(table.id);

        await manager.update(
          ResourceEntity,
          { id: table.id },
          placed
            ? {
                plan_x: placed.x,
                plan_y: placed.y,
                plan_w: placed.w,
                plan_h: placed.h,
                plan_rotation: placed.rotation,
                plan_shape: placed.shape,
              }
            : NO_PLACEMENT,
        );
      }

      const size = { plan_cols: plan.cols, plan_rows: plan.rows };

      if (zoneId) {
        await manager.update(TableZoneEntity, { id: zoneId }, size);
      } else {
        await manager.update(BusinessEntity, { id: businessId }, size);
      }

      await manager.delete(FloorElementEntity, {
        business_id: businessId,
        zone_id: zoneId ?? IsNull(),
      });

      if (plan.elements.length > 0) {
        await manager.save(
          FloorElementEntity,
          plan.elements.map((element) =>
            manager.create(FloorElementEntity, {
              business_id: businessId,
              zone_id: zoneId,
              kind: element.kind,
              label: element.label ?? null,
              x: element.x,
              y: element.y,
              w: element.w,
              h: element.h,
              rotation: element.rotation,
            }),
          ),
        );
      }
    });

    const canvases = await loadFloorPlans(this.dataSource.manager, businessId);

    return toFloorPlanView(canvases.find((canvas) => canvas.id === planId)!);
  }

  /** `main` = sin zona; cualquier otro id tiene que ser una zona del negocio. */
  private async resolveZoneId(
    manager: EntityManager,
    businessId: string,
    planId: string,
  ): Promise<string | null> {
    if (planId === MAIN_PLAN_ID) {
      return null;
    }

    const zone = await findOwnedZone(manager, businessId, planId);

    return zone.id;
  }
}
