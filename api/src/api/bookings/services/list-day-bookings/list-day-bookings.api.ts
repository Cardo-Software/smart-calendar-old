import type { RequestActor } from '../../../authentication';
import type { BookingView, DayBookingsQuery } from '../../dto';

/** Agenda del día del negocio, ordenada por hora. */
export abstract class ListDayBookingsApi {
  abstract execute(
    actor: RequestActor,
    query: DayBookingsQuery,
  ): Promise<BookingView[]>;
}
