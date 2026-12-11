import type { BookingView, RescheduleBookingDto } from '../../dto';
import type { BookingScope } from '../../support/booking-scope';

export type RescheduleBookingCommand = RescheduleBookingDto;

/** Mueve la reserva a otro hueco (y, desde mostrador, a otro recurso). */
export abstract class RescheduleBookingApi {
  abstract execute(
    scope: BookingScope,
    bookingId: string,
    command: RescheduleBookingCommand,
  ): Promise<BookingView>;
}
