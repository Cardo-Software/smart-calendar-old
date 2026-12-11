/** Tarjeta de sellos de un cliente en un servicio con promoción. */
export interface LoyaltyCardView {
  serviceId: string;
  serviceName: string;
  /** Visitas pagadas antes de la gratis ("cada 5, la 6ª gratis" = 5). */
  visitsRequired: number;
  /** Sellos hacia la próxima gratis, de 0 a `visitsRequired`. */
  stamps: number;
  /** Visitas gratis ganadas que aún no tienen cita: la próxima reserva sale gratis. */
  rewardsAvailable: number;
  /**
   * La gratis en juego ya se falló una vez (el cliente la canceló o no
   * llegó): si vuelve a fallar, la pierde.
   */
  lastChance: boolean;
  /** La cita gratis ya reservada, si hay una. */
  rewardBooking: { id: string; date: string; startTime: string } | null;
}
