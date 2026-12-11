import type { ResourceKind } from './public-business.types';

/**
 * Estados de una reserva. Los dos últimos los pone el mostrador cuando la
 * cita ya pasó, así que el cliente los lee pero nunca los provoca.
 */
export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW';

/** Filtro de "Mis citas": `upcoming` va de la más cercana en adelante. */
export type BookingScope = 'all' | 'upcoming' | 'past';

export interface CreateBookingRequest {
  resourceId: string;
  serviceId: string;
  /** Día natural en formato YYYY-MM-DD. */
  date: string;
  /** HH:MM; debe ser una de las horas que devolvió disponibilidad. */
  startTime: string;
  /** Comensales; obligatorio en restaurantes, sobra en una barbería. */
  partySize?: number;
  notes?: string | null;
}

/**
 * El cliente sólo cambia día y hora. Pasar la cita a otro recurso o a otro
 * servicio es cosa del mostrador, y el backend ni siquiera lo lee aquí.
 */
export interface RescheduleBookingRequest {
  date: string;
  startTime: string;
}

export interface Booking {
  id: string;
  status: BookingStatus;
  /** YYYY-MM-DD en la zona del negocio, no en la del teléfono. */
  date: string;
  /** HH:MM, también en la zona del negocio. */
  startTime: string;
  endTime: string;
  partySize: number | null;
  notes: string | null;
  client: { id: string; name: string; phone: string; email: string | null };
  resource: { id: string; name: string; kind: ResourceKind };
  service: {
    id: string;
    name: string;
    durationMinutes: number;
    /**
     * Lo que cuesta esta cita, en pesos, congelado al reservarla: si el
     * negocio sube la tarifa, quien ya reservó sigue viendo lo que aceptó.
     * `null` cuando el servicio no tenía precio anunciado.
     */
    price: number | null;
  };
  /** Cuándo salió el recordatorio, o null si todavía no ha salido. */
  reminderSentAt: string | null;
}
