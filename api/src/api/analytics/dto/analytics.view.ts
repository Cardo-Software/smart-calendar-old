/** Cómo se agrupa la serie: por día, por semana (lunes) o por mes. */
export type AnalyticsGranularity = 'DAY' | 'WEEK' | 'MONTH';

/** Reservas del período por estado. */
export interface BookingTotals {
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  completed: number;
  noShow: number;
}

/**
 * Dinero estimado con el precio ACTUAL de cada servicio: la reserva no guarda
 * el precio con el que se hizo.
 */
export interface RevenueTotals {
  /** Reservas atendidas. */
  earned: number;
  /** Reservas pendientes o confirmadas, aún por atender. */
  expected: number;
  /** Lo que no entró porque el cliente no se presentó. */
  lostToNoShows: number;
  /** Lo que no entró porque se canceló. */
  lostToCancellations: number;
  /** Lo cobrado por reserva atendida; null si no hubo ninguna. */
  averageTicket: number | null;
}

/** Tiempo reservado frente al tiempo de horario. */
export interface OccupancyTotals {
  bookedMinutes: number;
  scheduledMinutes: number;
}

export interface AnalyticsPeriod {
  from: string;
  to: string;
  bookings: BookingTotals;
  /** null en restaurantes: sus reservas no se cobran por servicio. */
  revenue: RevenueTotals | null;
  occupancy: OccupancyTotals;
}

/** Un tramo de la serie, desde `start` hasta el siguiente. */
export interface SeriesPoint {
  start: string;
  /** Pendientes o confirmadas. */
  upcoming: number;
  completed: number;
  noShow: number;
  cancelled: number;
}

export interface ResourceStats extends OccupancyTotals {
  resourceId: string;
  name: string;
  /** Reservas no canceladas. */
  bookings: number;
  completed: number;
  noShow: number;
  cancelled: number;
  revenue: number | null;
}

export interface ZoneStats extends OccupancyTotals {
  /** null: las mesas sin zona. */
  zoneId: string | null;
  name: string;
  bookings: number;
}

export interface ServiceStats {
  serviceId: string;
  name: string;
  /** Reservas no canceladas. */
  bookings: number;
  completed: number;
  revenue: number | null;
}

export interface AnalyticsView {
  current: AnalyticsPeriod;
  /** El período de la misma duración justo antes, para comparar. */
  previous: AnalyticsPeriod;
  granularity: AnalyticsGranularity;
  series: SeriesPoint[];
  /** Reservas no canceladas por [día de la semana, 0 = domingo][hora]. */
  heatmap: number[][];
  /** De más a menos reservas. */
  resources: ResourceStats[];
  /** Vacío si el negocio no tiene zonas. */
  zones: ZoneStats[];
  /** De más a menos reservas. */
  services: ServiceStats[];
}
