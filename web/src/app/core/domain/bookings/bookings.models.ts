import type { ResourceKind } from '../business/business.models';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';

export const ACTIVE_STATUSES: readonly BookingStatus[] = ['PENDING', 'CONFIRMED'];

export interface Booking {
  id: string;
  status: BookingStatus;
  /** YYYY-MM-DD en la zona del negocio. */
  date: string;
  startTime: string;
  endTime: string;
  partySize: number | null;
  notes: string | null;
  /** La visita gratis de la tarjeta de sellos. */
  loyaltyReward: boolean;
  client: { id: string; name: string; phone: string; email: string | null };
  resource: { id: string; name: string; kind: ResourceKind };
  service: { id: string; name: string; durationMinutes: number; price: number | null };
  reminderSentAt: string | null;
}

export interface CreateBookingPayload {
  clientId?: string;
  resourceId: string;
  serviceId: string;
  date: string;
  startTime: string;
  partySize?: number;
  notes?: string | null;
}

export interface RescheduleBookingPayload {
  date: string;
  startTime: string;
  resourceId?: string;
  serviceId?: string;
}

export type BookingListScope = 'all' | 'upcoming' | 'past';

export interface AvailabilitySlot {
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

export interface NextAvailableSlot {
  date: string;
  startTime: string;
  serviceId: string;
  serviceName: string;
}

/** Selección de un visitante sin cuenta, guardada hasta que inicie sesión. */
export interface PendingBookingDraft {
  slug: string;
  resourceId: string;
  serviceId: string;
  date: string;
  startTime: string;
  partySize?: number;
}
