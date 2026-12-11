/** Agenda de un día; sin recurso, la de todos. */
export interface DayBookingsQuery {
  /** YYYY-MM-DD. */
  date: string;
  resourceId?: string;
}

/** Vista de varios días: [from, to] inclusivo, máximo 31. */
export interface RangeBookingsQuery {
  from: string;
  to: string;
  resourceId?: string;
}

/**
 * Alta desde el mostrador. Aquí el cliente sí viaja: lo elige quien atiende,
 * y por eso `clientId` es obligatorio al contrario que en el portal.
 */
export interface CreateCounterBookingRequest {
  clientId: string;
  resourceId: string;
  serviceId: string;
  date: string;
  startTime: string;
  partySize?: number;
  notes?: string | null;
}

/**
 * Desde el mostrador se puede además pasar la reserva a otro recurso o
 * cambiarle el servicio, cosa que el cliente no puede hacer desde el portal.
 */
export interface CounterRescheduleRequest {
  date: string;
  startTime: string;
  resourceId?: string;
  serviceId?: string;
}
