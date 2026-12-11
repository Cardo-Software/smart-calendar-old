import { EntityManager, IsNull } from 'typeorm';

import { ServiceEntity } from '../../../domain/smart_calendar/entities';
import { ErrorCode, ResourceNotFoundException } from '../../common/exceptions';

/** Servicio activo del tenant, o 404. */
export async function findOwnedService(
  manager: EntityManager,
  businessId: string,
  serviceId: string,
): Promise<ServiceEntity> {
  const service = await manager.findOne(ServiceEntity, {
    where: { id: serviceId, business_id: businessId, archived_at: IsNull() },
  });

  if (!service) {
    throw new ResourceNotFoundException(
      ErrorCode.SERVICE_NOT_FOUND,
      'El servicio no existe.',
      { serviceId },
    );
  }

  return service;
}
