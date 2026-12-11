import type { Resource } from '../resources/resources.models';
import type { Service } from '../services/services.models';
import type { PublicResource, PublicService } from './business.models';

/**
 * El panel carga recursos y servicios por separado (con la relación en el
 * servicio); el formulario de reserva espera la forma pública (relación en
 * el recurso). Esta función une ambas para reutilizar el mismo formulario.
 */
export function toPublicCatalog(
  resources: readonly Resource[],
  services: readonly Service[],
): { resources: PublicResource[]; services: PublicService[] } {
  return {
    resources: resources.map((resource) => ({
      id: resource.id,
      name: resource.name,
      kind: resource.kind,
      description: resource.description,
      photo: resource.photo,
      capacity: resource.capacity,
      zone: resource.zone?.name ?? null,
      serviceIds: services
        .filter((service) => service.resourceIds.includes(resource.id))
        .map((service) => service.id),
    })),
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      durationMinutes: service.durationMinutes,
      price: service.price,
      loyaltyVisits: service.loyaltyVisits,
    })),
  };
}
