import type { Booking } from '../bookings/bookings.models';

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** true si el cliente se registró y puede entrar a la app. */
  hasAccess: boolean;
}

export interface ClientDetail extends Client {
  bookings: Booking[];
}

export interface ClientListFilters {
  search?: string;
  limit?: number;
  offset?: number;
}
