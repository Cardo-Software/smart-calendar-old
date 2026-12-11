/** Tarjeta de sellos de un cliente en un servicio con promoción. */
export interface LoyaltyCard {
  serviceId: string;
  serviceName: string;
  /** Visitas pagadas antes de la gratis ("cada 5, la 6ª gratis" = 5). */
  visitsRequired: number;
  /** Sellos hacia la próxima gratis, de 0 a `visitsRequired`. */
  stamps: number;
  /** Gratis ganadas que aún no tienen cita: la próxima reserva sale gratis. */
  rewardsAvailable: number;
  /** La gratis en juego ya se falló una vez: si vuelve a fallar, se pierde. */
  lastChance: boolean;
  /** La cita gratis ya reservada, si hay una. */
  rewardBooking: { id: string; date: string; startTime: string } | null;
}

/** Cómo va la tarjeta, ya resuelto para pintarla. */
export interface LoyaltyProgress {
  /**
   * Casillas llenas de la tarjeta en curso. Con una gratis ganada la
   * tarjeta ya volvió a empezar: los sellos de después cuentan para la
   * siguiente, y la gratis se muestra aparte.
   */
  filled: number;
  /** Tiene una gratis: ganada o ya reservada. */
  rewardReady: boolean;
  /** Visitas que faltan para la próxima gratis. */
  missing: number;
}

export function loyaltyProgress(card: LoyaltyCard): LoyaltyProgress {
  return {
    filled: card.stamps,
    rewardReady: rewardCount(card) > 0,
    missing: card.visitsRequired - card.stamps,
  };
}

/** Gratis que tiene el cliente en ese servicio: sin usar más la ya reservada. */
export function rewardCount(card: LoyaltyCard): number {
  return card.rewardsAvailable + (card.rewardBooking ? 1 : 0);
}

/** Lo último que el cliente vio de cada tarjeta, para saber qué es nuevo. */
export type LoyaltySeen = Record<string, { stamps: number; rewards: number }>;

/** Qué cambió en una tarjeta desde la última vez que el cliente la vio. */
export interface LoyaltyNews {
  card: LoyaltyCard;
  /** Sellos nuevos en la tarjeta en curso (los últimos `newStamps` llenos). */
  newStamps: number;
  /** Ganó una gratis desde la última vez. */
  newReward: boolean;
}

export function seenOf(cards: readonly LoyaltyCard[]): LoyaltySeen {
  return Object.fromEntries(
    cards.map((card) => [card.serviceId, { stamps: card.stamps, rewards: rewardCount(card) }]),
  );
}

/**
 * Compara las tarjetas con lo que el cliente vio la última vez. Una tarjeta
 * que no había visto nunca no es noticia: sólo se guarda. Al ganar una
 * gratis la tarjeta vuelve a empezar, así que todos sus sellos son nuevos.
 */
export function loyaltyNews(cards: readonly LoyaltyCard[], seen: LoyaltySeen): LoyaltyNews[] {
  const news: LoyaltyNews[] = [];

  for (const card of cards) {
    const before = seen[card.serviceId];
    if (!before) continue;

    const newReward = rewardCount(card) > before.rewards;
    const newStamps = newReward ? card.stamps : Math.max(card.stamps - before.stamps, 0);

    if (newReward || newStamps > 0) {
      news.push({ card, newStamps, newReward });
    }
  }

  return news;
}
