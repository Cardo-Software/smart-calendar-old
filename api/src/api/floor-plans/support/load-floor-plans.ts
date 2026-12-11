import { EntityManager, IsNull } from 'typeorm';

import {
  BusinessEntity,
  FloorElementEntity,
  ResourceEntity,
  ResourceKind,
  TableZoneEntity,
} from '../../../domain/smart_calendar/entities';
import {
  DEFAULT_PLAN_COLS,
  DEFAULT_PLAN_ROWS,
  MAIN_PLAN_ID,
} from './floor-plan-limits';

/** Un lienzo con sus filas, antes de convertirlo en vista. */
export interface FloorPlanCanvas {
  /** `main` o el id de la zona. */
  id: string;
  zoneId: string | null;
  /** Nombre de la zona, o el que el dueño puso al principal (null = por defecto). */
  name: string | null;
  cols: number;
  rows: number;
  /** Mesas activas de ese lienzo, colocadas o no, por nombre. */
  tables: ResourceEntity[];
  elements: FloorElementEntity[];
}

/**
 * Todos los lienzos del negocio: primero el suyo (mesas sin zona) y luego
 * uno por zona, por nombre.
 */
export async function loadFloorPlans(
  manager: EntityManager,
  businessId: string,
): Promise<FloorPlanCanvas[]> {
  const [business, zones, tables, elements] = await Promise.all([
    manager.findOne(BusinessEntity, { where: { id: businessId } }),
    manager.find(TableZoneEntity, {
      where: { business_id: businessId },
      order: { name: 'ASC' },
    }),
    manager.find(ResourceEntity, {
      where: {
        business_id: businessId,
        kind: ResourceKind.TABLE,
        archived_at: IsNull(),
      },
      order: { name: 'ASC' },
    }),
    manager.find(FloorElementEntity, {
      where: { business_id: businessId },
      order: { created_at: 'ASC' },
    }),
  ]);

  const canvas = (
    id: string,
    zoneId: string | null,
    name: string | null,
    size: { plan_cols: number | null; plan_rows: number | null } | null,
  ): FloorPlanCanvas => ({
    id,
    zoneId,
    name,
    cols: size?.plan_cols ?? DEFAULT_PLAN_COLS,
    rows: size?.plan_rows ?? DEFAULT_PLAN_ROWS,
    tables: tables.filter((table) => table.zone_id === zoneId),
    elements: elements.filter((element) => element.zone_id === zoneId),
  });

  return [
    canvas(MAIN_PLAN_ID, null, business?.plan_name ?? null, business),
    ...zones.map((zone) => canvas(zone.id, zone.id, zone.name, zone)),
  ];
}
