import type { AvailabilityView } from '../../dto';

export interface GetAvailabilityQuery {
  /** Tenant: viene del token o del slug, nunca del cliente. */
  businessId: string;
  resourceId: string;
  serviceId: string;
  /** YYYY-MM-DD en la zona del negocio. */
  date: string;
  partySize?: number;
  /**
   * Al reagendar, la reserva que se mueve no debe bloquearse a sí misma el
   * hueco que ocupa ahora.
   */
  excludeBookingId?: string;
}

/**
 * Horas de inicio en las que cabe el servicio con ese recurso ese día:
 * horario semanal menos reservas vivas, en pasos de la duración del servicio.
 */
export abstract class GetAvailabilityApi {
  abstract execute(query: GetAvailabilityQuery): Promise<AvailabilityView>;
}
