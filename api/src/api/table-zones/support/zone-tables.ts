import { EntityManager, IsNull, Not } from 'typeorm';

import {
  ResourceEntity,
  ResourceKind,
  TableZoneEntity,
} from '../../../domain/smart_calendar/entities';
import { ErrorCode, ResourceConflictException } from '../../common/exceptions';

/** Mesas activas por zona. */
export async function countTablesByZone(
  manager: EntityManager,
  businessId: string,
): Promise<Map<string, number>> {
  const tables = await manager.find(ResourceEntity, {
    where: {
      business_id: businessId,
      kind: ResourceKind.TABLE,
      archived_at: IsNull(),
      zone_id: Not(IsNull()),
    },
  });
  const counts = new Map<string, number>();

  for (const table of tables) {
    counts.set(table.zone_id!, (counts.get(table.zone_id!) ?? 0) + 1);
  }

  return counts;
}

/**
 * Dos zonas no se llaman igual. La columna compara sin mayúsculas ni
 * acentos, así que "Terraza" y "terraza" chocan, como en la base.
 */
export async function assertZoneNameFree(
  manager: EntityManager,
  businessId: string,
  name: string,
  exceptId?: string,
): Promise<void> {
  const duplicate = await manager.existsBy(TableZoneEntity, {
    business_id: businessId,
    name,
    ...(exceptId ? { id: Not(exceptId) } : {}),
  });

  if (duplicate) {
    throw new ResourceConflictException(
      ErrorCode.TABLE_ZONE_NAME_TAKEN,
      'Ya existe una zona con ese nombre.',
      { name },
    );
  }
}
