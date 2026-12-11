import { BusinessRuleException, ErrorCode } from '../../common/exceptions';

/**
 * Límites del portal del cliente, para que una sola persona no acapare la
 * agenda ni la use de borrador. El mostrador no los tiene: el negocio decide.
 */
export const MAX_ACTIVE_BOOKINGS_PER_CLIENT = 2;
export const MAX_CLIENT_CANCELLATIONS_PER_WEEK = 1;
export const CANCELLATION_WINDOW_MS = 7 * 24 * 3600_000;

/** Reservas pendientes o confirmadas que aún no han pasado. */
export function assertClientCanBook(activeBookings: number): void {
  if (activeBookings >= MAX_ACTIVE_BOOKINGS_PER_CLIENT) {
    throw new BusinessRuleException(
      ErrorCode.BOOKING_LIMIT_REACHED,
      `Ya tienes ${MAX_ACTIVE_BOOKINGS_PER_CLIENT} reservas activas. Cuando pase o canceles una podrás hacer otra.`,
      { limit: MAX_ACTIVE_BOOKINGS_PER_CLIENT },
    );
  }
}

/** Cancelaciones hechas por el cliente en los últimos 7 días. */
export function assertClientCanCancel(recentCancellations: number): void {
  if (recentCancellations >= MAX_CLIENT_CANCELLATIONS_PER_WEEK) {
    throw new BusinessRuleException(
      ErrorCode.CANCELLATION_LIMIT_REACHED,
      'Ya cancelaste una reserva esta semana. Si necesitas cambiarla, reagéndala o contacta al negocio.',
      { limit: MAX_CLIENT_CANCELLATIONS_PER_WEEK, windowDays: 7 },
    );
  }
}

/** Desde cuándo cuentan las cancelaciones. */
export function cancellationWindowStart(now: Date): Date {
  return new Date(now.getTime() - CANCELLATION_WINDOW_MS);
}
