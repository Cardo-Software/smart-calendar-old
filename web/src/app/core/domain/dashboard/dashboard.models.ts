import type { Booking } from '../bookings/bookings.models';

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
  bookedMinutes: number;
  scheduledMinutes: number;
}

export interface SetupChecklist {
  hasResources: boolean;
  hasServices: boolean;
  hasSchedule: boolean;
  hasLinkedServices: boolean;
}

export interface DashboardSummary {
  date: string;
  today: DayCounters;
  upcomingWeek: number;
  nextBookings: Booking[];
  occupancy: ResourceOccupancy[];
  newClientsThisMonth: number;
  setup: SetupChecklist;
}
