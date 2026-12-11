import type { Booking } from './bookings.types';

/** Ficha del cliente tal como la ve el negocio. Nunca lleva la contraseña. */
export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** true si se registró él mismo y puede entrar a la app. */
  hasAccess: boolean;
}

export interface ClientDetail extends Client {
  /** Historial completo, de la más reciente a la más antigua. */
  bookings: Booking[];
}

export interface ListClientsQuery {
  /** Busca en nombre, teléfono y correo. */
  search?: string;
  limit?: number;
  offset?: number;
}
