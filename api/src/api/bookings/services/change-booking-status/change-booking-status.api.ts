import type { BookingView } from '../../dto';
import type { BookingScope } from '../../support/booking-scope';

/** Acciones de estado disponibles. `complete`/`no-show` son sólo de mostrador. */
export type BookingStatusAction = 'confirm' | 'cancel' | 'complete' | 'no-show';

export abstract class ChangeBookingStatusApi {
  abstract execute(
    scope: BookingScope,
    bookingId: string,
    action: BookingStatusAction,
  ): Promise<BookingView>;
}
