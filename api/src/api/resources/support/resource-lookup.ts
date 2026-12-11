import { EntityManager, IsNull } from 'typeorm';

import {
  ResourceEntity,
  ResourceScheduleEntity,
  ResourceServiceEntity,
} from '../../../domain/smart_calendar/entities';
import { ErrorCode, ResourceNotFoundException } from '../../common/exceptions';

/** Recurso activo del tenant, o 404 (también para ids de otro negocio). */
export async function findOwnedResource(
  manager: EntityManager,
  businessId: string,
  resourceId: string,
): Promise<ResourceEntity> {
  const resource = await manager.findOne(ResourceEntity, {
    where: { id: resourceId, business_id: businessId, archived_at: IsNull() },
  });

  if (!resource) {
    throw new ResourceNotFoundException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'El recurso no existe.',
      { resourceId },
    );
  }

  return resource;
}

/** Horario semanal ordenado por día y hora de inicio. */
export function loadSchedule(
  manager: EntityManager,
  resourceId: string,
): Promise<ResourceScheduleEntity[]> {
  return manager.find(ResourceScheduleEntity, {
    where: { resource_id: resourceId },
    order: { weekday: 'ASC', start_minute: 'ASC' },
  });
}

/** Ids de los servicios que ofrece el recurso. */
export async function loadServiceIds(
  manager: EntityManager,
  resourceId: string,
): Promise<string[]> {
  const links = await manager.find(ResourceServiceEntity, {
    where: { resource_id: resourceId },
  });

  return links.map((link) => link.service_id);
}
