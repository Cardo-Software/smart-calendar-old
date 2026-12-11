/** Lo que un visitante ya eligió de su cita antes de que se le pidiera cuenta. */
export interface PendingBookingDraft {
  /** El negocio en el que se eligió: sólo se retoma dentro de ese mismo. */
  slug: string;
  barberId: string;
  serviceId: string;
  /** Día natural en formato YYYY-MM-DD, en hora local. */
  date: string;
  /** Hora de inicio en formato HH:MM. */
  startTime: string;
  /** Comensales, en un restaurante; el resto de giros no lo lleva. */
  partySize?: number;
}
