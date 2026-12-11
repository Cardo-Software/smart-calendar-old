export interface AvailabilityQuery {
  /** Día natural en formato YYYY-MM-DD. */
  date: string;
  /** Su duración decide las horas que ofrece el backend. */
  serviceId: string;
  /** Comensales; en restaurantes descarta las mesas que no dan abasto. */
  partySize?: number;
}

export interface AvailabilitySlot {
  /** Hora de inicio en formato HH:MM. */
  startTime: string;
  endTime: string;
}

export interface Availability {
  date: string;
  resourceId: string;
  serviceId: string;
  durationMinutes: number;
  slots: AvailabilitySlot[];
}
