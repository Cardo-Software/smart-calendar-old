import type { BookingListScope, BookingView } from '../../dto';

export interface ListClientBookingsQuery {
  businessId: string;
  clientId: string;
  scope: BookingListScope;
}

/** "Mis reservas" del cliente: próximas, pasadas o todas. */
export abstract class ListClientBookingsApi {
  abstract execute(query: ListClientBookingsQuery): Promise<BookingView[]>;
}
