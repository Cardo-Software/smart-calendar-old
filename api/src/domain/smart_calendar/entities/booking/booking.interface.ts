/**
 * Transiciones permitidas:
 *   PENDING   -> CONFIRMED | CANCELLED
 *   CONFIRMED -> CANCELLED | COMPLETED | NO_SHOW
 * Reagendar mueve starts_at/ends_at sin cambiar de estado.
 */
export const BookingStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CANCELLED: 'CANCELLED',
  COMPLETED: 'COMPLETED',
  NO_SHOW: 'NO_SHOW',
} as const;

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const BOOKING_STATUSES = Object.values(BookingStatus);

/** Estados que siguen ocupando hueco en la agenda. */
export const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];

/** Quién canceló: el cliente (portal o enlace del correo) o el negocio. */
export const CancelledBy = {
  CLIENT: 'CLIENT',
  BUSINESS: 'BUSINESS',
} as const;

export type CancelledBy = (typeof CancelledBy)[keyof typeof CancelledBy];

export const CANCELLED_BY_VALUES = Object.values(CancelledBy);

/** Cita o reserva. Sustituye al "appointment" del piloto. */
export interface IBooking {
  id: string;
  business_id: string;
  resource_id: string;
  service_id: string;
  client_id: string;
  /** Hora local del negocio codificada como UTC (convenio del proyecto). */
  starts_at: Date;
  ends_at: Date;
  status: BookingStatus;
  /** Comensales; obligatorio en restaurantes, null en el resto. */
  party_size: number | null;
  notes: string | null;
  /** La visita gratis de la tarjeta de sellos del servicio. */
  loyalty_reward: boolean;
  /** Null mientras no haya salido el recordatorio. */
  reminder_sent_at: Date | null;
  /** Instante real de la cancelación y quién la hizo; null si no se canceló. */
  cancelled_at: Date | null;
  cancelled_by: CancelledBy | null;
  created_at: Date;
  updated_at: Date;
}
