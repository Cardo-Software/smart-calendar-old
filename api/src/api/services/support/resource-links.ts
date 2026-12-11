import { EntityManager, In, IsNull } from 'typeorm';

import {
  ResourceEntity,
  ResourceServiceEntity,
} from '../../../domain/smart_calendar/entities';
import { ErrorCode, ResourceNotFoundException } from '../../common/exceptions';

/**
 * Comprueba que todos los recursos existen, están activos y son del tenant.
 * Un id ajeno responde 404 como si no existiera (ADR 0002).
 */
export async function assertResourcesBelong(
  manager: EntityManager,
  businessId: string,
  resourceIds: readonly string[],
): Promise<void> {
  const unique = [...new Set(resourceIds)];

  if (unique.length === 0) {
    return;
  }

  const found = await manager.count(ResourceEntity, {
    where: { id: In(unique), business_id: businessId, archived_at: IsNull() },
  });

  if (found !== unique.length) {
    throw new ResourceNotFoundException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Alguno de los recursos indicados no existe.',
      { resourceIds: unique },
    );
  }
}

/** Sustituye el conjunto de recursos que ofrecen un servicio. */
export async function replaceServiceResources(
  manager: EntityManager,
  serviceId: string,
  resourceIds: readonly string[],
): Promise<string[]> {
  const unique = [...new Set(resourceIds)];

  await manager.delete(ResourceServiceEntity, { service_id: serviceId });

  if (unique.length > 0) {
    await manager.insert(
      ResourceServiceEntity,
      unique.map((resourceId) => ({
        resource_id: resourceId,
        service_id: serviceId,
      })),
    );
  }

  return unique;
}

/** Recursos que ofrecen cada servicio, agrupados por id de servicio. */
export async function resourceIdsByService(
  manager: EntityManager,
  serviceIds: readonly string[],
): Promise<Map<string, string[]>> {
  const grouped = new Map<string, string[]>();

  if (serviceIds.length === 0) {
    return grouped;
  }

  const links = await manager.find(ResourceServiceEntity, {
    where: { service_id: In([...serviceIds]) },
  });

  for (const link of links) {
    const bucket = grouped.get(link.service_id) ?? [];
    bucket.push(link.resource_id);
    grouped.set(link.service_id, bucket);
  }

  return grouped;
}
