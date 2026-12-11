import { BookingStatus } from '../../../domain/smart_calendar/entities';
import { BusinessRuleException, ErrorCode } from '../../common/exceptions';

/**
 * Máquina de estados de la reserva.
 *
 * PENDING   -> CONFIRMED | CANCELLED
 * CONFIRMED -> CANCELLED | COMPLETED | NO_SHOW
 * CANCELLED, COMPLETED, NO_SHOW -> (finales)
 *
 * Reagendar mueve el horario sin tocar el estado, y sólo si aún está viva.
 */
export const CONFIRMABLE_FROM: readonly BookingStatus[] = [
  BookingStatus.PENDING,
];
export const CANCELLABLE_FROM: readonly BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];
export const RESCHEDULABLE_FROM: readonly BookingStatus[] = CANCELLABLE_FROM;
/** Sólo el negocio cierra una reserva, y sólo si la había confirmado. */
export const CLOSABLE_FROM: readonly BookingStatus[] = [
  BookingStatus.CONFIRMED,
];

const INVALID_STATE_MESSAGE: Record<BookingStatus, string> = {
  PENDING: 'La reserva sigue pendiente.',
  CONFIRMED: 'La reserva ya está confirmada.',
  CANCELLED: 'La reserva está cancelada.',
  COMPLETED: 'La reserva ya se completó.',
  NO_SHOW: 'La reserva quedó marcada como no asistió.',
};

/** Lanza si el estado actual no admite la transición. */
export function assertTransitionAllowed(
  bookingId: string,
  current: BookingStatus,
  allowedFrom: readonly BookingStatus[],
): void {
  if (!allowedFrom.includes(current)) {
    throw new BusinessRuleException(
      ErrorCode.BOOKING_INVALID_STATE,
      INVALID_STATE_MESSAGE[current],
      { bookingId, currentStatus: current },
    );
  }
}
