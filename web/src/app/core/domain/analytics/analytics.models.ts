export type AnalyticsGranularity = 'DAY' | 'WEEK' | 'MONTH';

export interface BookingTotals {
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  completed: number;
  noShow: number;
}

/** Estimado con el precio actual de cada servicio. */
export interface RevenueTotals {
  earned: number;
  expected: number;
  lostToNoShows: number;
  lostToCancellations: number;
  averageTicket: number | null;
}

export interface OccupancyTotals {
  bookedMinutes: number;
  scheduledMinutes: number;
}

export interface AnalyticsPeriod {
  from: string;
  to: string;
  bookings: BookingTotals;
  /** null en restaurantes. */
  revenue: RevenueTotals | null;
  occupancy: OccupancyTotals;
}

export interface SeriesPoint {
  start: string;
  upcoming: number;
  completed: number;
  noShow: number;
  cancelled: number;
}

export interface ResourceStats extends OccupancyTotals {
  resourceId: string;
  name: string;
  bookings: number;
  completed: number;
  noShow: number;
  cancelled: number;
  revenue: number | null;
}

export interface ZoneStats extends OccupancyTotals {
  zoneId: string | null;
  name: string;
  bookings: number;
}

export interface ServiceStats {
  serviceId: string;
  name: string;
  bookings: number;
  completed: number;
  revenue: number | null;
}

export interface Analytics {
  current: AnalyticsPeriod;
  previous: AnalyticsPeriod;
  granularity: AnalyticsGranularity;
  series: SeriesPoint[];
  /** [día de la semana, 0 = domingo][hora]. */
  heatmap: number[][];
  resources: ResourceStats[];
  zones: ZoneStats[];
  services: ServiceStats[];
}
