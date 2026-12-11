import type { RequestActor } from '../../../authentication';
import type { BookingView, RangeBookingsQuery } from '../../dto';

/** Reservas entre dos días (vista semanal). */
export abstract class ListRangeBookingsApi {
  abstract execute(
    actor: RequestActor,
    query: RangeBookingsQuery,
  ): Promise<BookingView[]>;
}
