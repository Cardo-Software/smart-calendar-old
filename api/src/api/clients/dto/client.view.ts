import type { ClientRecord } from '../../../domain/smart_calendar/adapters/client';
import type { ClientEntity } from '../../../domain/smart_calendar/entities';
import type { BookingView } from '../../bookings/dto/booking.view';

/** Ficha del cliente tal como la ve el negocio. Nunca lleva el hash. */
export interface ClientView {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** true si el cliente se registró y puede entrar a la app. */
  hasAccess: boolean;
}

export interface ClientDetailView extends ClientView {
  /** Historial completo, de la más reciente a la más antigua. */
  bookings: BookingView[];
}

export function toClientView(source: ClientEntity | ClientRecord): ClientView {
  if ('registered_at' in source) {
    return {
      id: source.id,
      name: source.name,
      phone: source.phone,
      email: source.email,
      hasAccess: source.registered_at !== null && source.deleted_at === null,
    };
  }

  return {
    id: source.id,
    name: source.name,
    phone: source.phone,
    email: source.email,
    hasAccess: source.hasAccess,
  };
}
