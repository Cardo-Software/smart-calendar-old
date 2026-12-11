import type { ServiceEntity } from '../../../domain/smart_calendar/entities';

/** Servicio del catálogo con los recursos que lo ofrecen. */
export interface ServiceView {
  id: string;
  name: string;
  durationMinutes: number;
  price: number | null;
  /** Tarjeta de sellos: visitas pagadas antes de la gratis; null = sin promoción. */
  loyaltyVisits: number | null;
  resourceIds: string[];
}

export function toServiceView(
  entity: ServiceEntity,
  resourceIds: string[] = [],
): ServiceView {
  return {
    id: entity.id,
    name: entity.name,
    durationMinutes: entity.duration_minutes,
    price: entity.price,
    loyaltyVisits: entity.loyalty_visits,
    resourceIds,
  };
}
