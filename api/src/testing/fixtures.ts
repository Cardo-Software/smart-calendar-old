import type { BusinessRecord } from '../domain/smart_calendar/adapters/business';
import type { ClientRecord } from '../domain/smart_calendar/adapters/client';
import type { RequestActor } from '../api/authentication';
import type { BookingView } from '../api/bookings/dto/booking.view';

/** Datos de prueba compartidos por los specs. Sólo para tests. */

export const BUSINESS: BusinessRecord = {
  id: 'biz-1',
  slug: 'estetica-luz',
  name: 'Estética Luz',
  type: 'SALON',
  timezone: 'America/Mexico_City',
  address: null,
  phone: null,
  contactEmail: null,
  photo: null,
  headline: null,
  description: null,
  googleReviewUrl: null,
  remindersEnabled: true,
  reminderHoursBefore: 24,
};

export const RESTAURANT: BusinessRecord = {
  ...BUSINESS,
  id: 'biz-2',
  slug: 'la-trattoria',
  name: 'La Trattoria',
  type: 'RESTAURANT',
};

export const OWNER: RequestActor = {
  id: 'acc-1',
  kind: 'ACCOUNT',
  role: 'OWNER',
  businessId: 'biz-1',
  sessionId: 'ses-1',
};

export const CLIENT: ClientRecord = {
  id: 'cli-1',
  businessId: 'biz-1',
  name: 'María',
  phone: '5512345678',
  email: 'maria@example.com',
  hasAccess: true,
  hasPassword: true,
  emailVerified: true,
};

export const BOOKING: BookingView = {
  id: 'bk-1',
  status: 'PENDING',
  date: '2026-09-20',
  startTime: '10:00',
  endTime: '10:45',
  partySize: null,
  notes: null,
  loyaltyReward: false,
  client: {
    id: 'cli-1',
    name: 'María',
    phone: '5512345678',
    email: 'maria@example.com',
    emailVerified: true,
  },
  resource: { id: 'res-1', name: 'Ana Torres', kind: 'STAFF' },
  service: { id: 'svc-1', name: 'Corte', durationMinutes: 45, price: 250 },
  reminderSentAt: null,
};
