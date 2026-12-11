import type { EntityManager } from 'typeorm';

import {
  BusinessEntity,
  type ServiceEntity,
} from '../../../domain/smart_calendar/entities';
import { wallClockAt } from '../../common/time';

/**
 * Enciende, cambia o apaga la tarjeta de sellos del servicio. La primera vez
 * que se enciende marca desde cuándo cuentan las visitas; apagarla no borra
 * esa marca, así que volver a encenderla conserva el avance de los clientes.
 */
export async function applyLoyaltyVisits(
  manager: EntityManager,
  service: ServiceEntity,
  visits: number | null,
  now: Date,
): Promise<void> {
  service.loyalty_visits = visits;

  if (visits !== null && service.loyalty_since === null) {
    const business = await manager.findOne(BusinessEntity, {
      where: { id: service.business_id },
      select: ['id', 'timezone'],
    });

    service.loyalty_since = wallClockAt(now, business?.timezone ?? 'UTC');
  }
}
