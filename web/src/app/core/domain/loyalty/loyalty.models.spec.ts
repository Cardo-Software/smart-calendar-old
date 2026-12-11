import { loyaltyNews, loyaltyProgress, seenOf, type LoyaltyCard } from './loyalty.models';

function card(overrides: Partial<LoyaltyCard> = {}): LoyaltyCard {
  return {
    serviceId: 'corte',
    serviceName: 'Corte de pelo',
    visitsRequired: 5,
    stamps: 0,
    rewardsAvailable: 0,
    lastChance: false,
    rewardBooking: null,
    ...overrides,
  };
}

describe('loyaltyProgress', () => {
  it('con una gratis ganada muestra los sellos de la tarjeta nueva, no la llena', () => {
    expect(loyaltyProgress(card({ stamps: 1, rewardsAvailable: 1 }))).toEqual({
      filled: 1,
      rewardReady: true,
      missing: 4,
    });
  });
});

describe('loyaltyNews', () => {
  it('una tarjeta nunca vista no es noticia', () => {
    expect(loyaltyNews([card({ stamps: 3 })], {})).toEqual([]);
  });

  it('un sello más es noticia de un sello', () => {
    const before = seenOf([card({ stamps: 2 })]);

    expect(loyaltyNews([card({ stamps: 3 })], before)).toEqual([
      { card: card({ stamps: 3 }), newStamps: 1, newReward: false },
    ]);
  });

  it('llenar la tarjeta es noticia de gratis, aunque ya esté apartada en una cita', () => {
    const before = seenOf([card({ stamps: 4 })]);
    const now = card({
      stamps: 0,
      rewardBooking: { id: 'b1', date: '2026-11-14', startTime: '17:00' },
    });

    expect(loyaltyNews([now], before)).toEqual([{ card: now, newStamps: 0, newReward: true }]);
  });

  it('gastar la gratis no es noticia', () => {
    const before = seenOf([card({ stamps: 1, rewardsAvailable: 1 })]);

    expect(loyaltyNews([card({ stamps: 1 })], before)).toEqual([]);
  });
});
