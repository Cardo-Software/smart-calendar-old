import type { Booking } from './bookings.types';

export interface DayCounters {
  total: number;
  pending: number;
  confirmed: number;
  cancelled: number;
  completed: number;
  noShow: number;
}

export interface ResourceOccupancy {
  resourceId: string;
  resourceName: string;
  /** Minutos reservados —vivos— ese día. */
  bookedMinutes: number;
  /** Minutos de horario ese día; 0 si no trabaja. */
  scheduledMinutes: number;
}

/** Qué le falta al negocio para poder recibir reservas. */
export interface SetupChecklist {
  hasResources: boolean;
  hasServices: boolean;
  hasSchedule: boolean;
  hasLinkedServices: boolean;
}

export interface DashboardSummary {
  date: string;
  today: DayCounters;
  /** Reservas vivas en los próximos 7 días, sin contar hoy. */
  upcomingWeek: number;
  /** Las siguientes reservas vivas a partir de ahora. */
  nextBookings: Booking[];
  occupancy: ResourceOccupancy[];
  newClientsThisMonth: number;
  setup: SetupChecklist;
}
