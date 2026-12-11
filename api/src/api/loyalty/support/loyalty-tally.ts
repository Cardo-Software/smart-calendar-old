import {
  ACTIVE_BOOKING_STATUSES,
  BookingStatus,
  CancelledBy,
} from '../../../domain/smart_calendar/entities';

/**
 * Veces que el cliente puede fallar la cita gratis (cancelarla él o no
 * llegar) antes de perderla: a la primera le queda una oportunidad más, a la
 * segunda la pierde.
 */
export const REWARD_ATTEMPTS = 2;

/** Lo que importa de una cita para la tarjeta de sellos. */
export interface LoyaltyVisit {
  status: BookingStatus;
  /** Es la cita gratis. */
  reward: boolean;
  /** Quién la canceló, si se canceló. */
  cancelledBy: CancelledBy | null;
}

export interface LoyaltyTally {
  /** Sellos hacia la próxima gratis, de 0 a `visitsRequired`. */
  stamps: number;
  /** Premios ganados que todavía no están en ninguna cita. */
  available: number;
  /** Citas gratis reservadas que aún no se atienden. */
  held: number;
  /** Premios perdidos por fallar la cita gratis demasiadas veces. */
  lost: number;
  /**
   * La gratis en juego ya se falló una vez: si vuelve a fallar, se pierde.
   * Sólo tiene sentido mientras haya una gratis disponible o reservada.
   */
  lastChance: boolean;
}

/**
 * El cliente falló la cita gratis: la canceló él o no llegó. Si la canceló
 * el negocio no es culpa suya y no le cuenta.
 */
function isFailedReward(visit: LoyaltyVisit): boolean {
  if (!visit.reward) return false;

  return (
    visit.status === BookingStatus.NO_SHOW ||
    (visit.status === BookingStatus.CANCELLED &&
      visit.cancelledBy === CancelledBy.CLIENT)
  );
}

/**
 * Cuenta la tarjeta de un cliente en un servicio. Sólo las visitas atendidas
 * suman sello; la gratis se gasta cuando se atiende y, mientras está
 * reservada, aparta su premio para que no se reparta dos veces. Fallar la
 * gratis `REWARD_ATTEMPTS` veces seguidas la pierde.
 *
 * `visits` son las citas del cliente en ese servicio desde que se activó la
 * promoción, en orden cronológico: los fallos se cuentan sobre la gratis en
 * juego y una gratis atendida empieza la cuenta de nuevo.
 */
export function tallyLoyalty(
  visitsRequired: number,
  visits: readonly LoyaltyVisit[],
): LoyaltyTally {
  let paid = 0;
  let redeemed = 0;
  let held = 0;
  let lost = 0;
  let failures = 0;

  for (const visit of visits) {
    if (visit.status === BookingStatus.COMPLETED) {
      if (visit.reward) {
        redeemed++;
        failures = 0;
      } else {
        paid++;
      }
    } else if (visit.reward && ACTIVE_BOOKING_STATUSES.includes(visit.status)) {
      held++;
    } else if (isFailedReward(visit)) {
      failures++;

      if (failures >= REWARD_ATTEMPTS) {
        lost++;
        failures = 0;
      }
    }
  }

  const earned = Math.floor(paid / visitsRequired);
  const used = redeemed + held + lost;
  const available = Math.max(earned - used, 0);
  // Si el negocio subió el número de visitas después de regalar, `used`
  // puede pasar a `earned`: lo regalado no se descuenta de sellos futuros.
  const stamps = paid - Math.max(earned, used) * visitsRequired;

  return {
    stamps: Math.min(Math.max(stamps, 0), visitsRequired),
    available,
    held,
    lost,
    lastChance: failures > 0 && (available > 0 || held > 0),
  };
}
