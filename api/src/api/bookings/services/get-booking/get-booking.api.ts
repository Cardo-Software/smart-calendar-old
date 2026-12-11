import type { BookingView } from '../../dto';
import type { BookingScope } from '../../support/booking-scope';

/** Una reserva dentro del alcance del actor; ajena -> 404. */
export abstract class GetBookingApi {
  abstract execute(
    scope: BookingScope,
    bookingId: string,
  ): Promise<BookingView>;
}
