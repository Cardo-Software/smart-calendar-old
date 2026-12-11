import { EntityManager } from 'typeorm';

import {
  ResourceKind,
  TableZoneEntity,
} from '../../../domain/smart_calendar/entities';
import {
  ErrorCode,
  ResourceNotFoundException,
  ValidationException,
} from '../../common/exceptions';

/** La zona tal como la muestra una mesa. */
export interface ZoneRef {
  id: string;
  name: string;
}

/** Zonas del negocio por id, para poner nombre a las de cada mesa. */
export async function loadZoneRefs(
  manager: EntityManager,
  businessId: string,
): Promise<Map<string, ZoneRef>> {
  const zones = await manager.find(TableZoneEntity, {
    where: { business_id: businessId },
  });

  return new Map(
    zones.map((zone) => [zone.id, { id: zone.id, name: zone.name }]),
  );
}

/** Zona del tenant, o 404 (también para ids de otro negocio). */
export async function findOwnedZone(
  manager: EntityManager,
  businessId: string,
  zoneId: string,
): Promise<TableZoneEntity> {
  const zone = await manager.findOne(TableZoneEntity, {
    where: { id: zoneId, business_id: businessId },
  });

  if (!zone) {
    throw new ResourceNotFoundException(
      ErrorCode.TABLE_ZONE_NOT_FOUND,
      'La zona no existe.',
      { zoneId },
    );
  }

  return zone;
}

/**
 * La zona que se quiere poner a un recurso: sólo las mesas van en una, y
 * tiene que ser del mismo negocio. Null la quita.
 */
export async function resolveZoneFor(
  manager: EntityManager,
  businessId: string,
  kind: ResourceKind,
  zoneId: string | null,
): Promise<ZoneRef | null> {
  if (zoneId === null) {
    return null;
  }

  if (kind !== ResourceKind.TABLE) {
    throw new ValidationException(
      ErrorCode.RELATED_RESOURCE_INVALID,
      'Sólo las mesas van en una zona.',
      { zoneId },
    );
  }

  const zone = await findOwnedZone(manager, businessId, zoneId);

  return { id: zone.id, name: zone.name };
}
