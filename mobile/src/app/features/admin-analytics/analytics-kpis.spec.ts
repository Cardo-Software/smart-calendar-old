import type { Analytics, AnalyticsPeriod } from '../../api/analytics.types';
import {
  bookingKpis,
  changeOf,
  changeText,
  changeTone,
  occupancyOf,
  presetRange,
  revenueKpis,
} from './analytics-kpis';

function period(overrides: Partial<AnalyticsPeriod> = {}): AnalyticsPeriod {
  return {
    from: '2026-09-01',
    to: '2026-09-30',
    bookings: {
      total: 10,
      pending: 1,
      confirmed: 1,
      cancelled: 2,
      completed: 5,
      noShow: 1,
    },
    revenue: {
      earned: 750,
      expected: 300,
      lostToNoShows: 150,
      lostToCancellations: 300,
      averageTicket: 150,
    },
    occupancy: { bookedMinutes: 300, scheduledMinutes: 1200 },
    ...overrides,
  };
}

function analytics(
  current: AnalyticsPeriod,
  previous: AnalyticsPeriod,
): Analytics {
  return {
    current,
    previous,
    granularity: 'DAY',
    series: [],
    heatmap: [],
    resources: [],
    zones: [],
    services: [],
  };
}

describe('analytics-kpis', () => {
  it('presetRange termina hoy y cubre los días del preset', () => {
    expect(presetRange('30d', '2026-09-30')).toEqual({
      from: '2026-09-01',
      to: '2026-09-30',
    });
    expect(presetRange('7d', '2026-01-03').from).toBe('2025-12-28');
  });

  it('changeOf no compara contra la nada', () => {
    expect(changeOf(12, 10)).toBe(20);
    expect(changeOf(3, 0)).toBeNull();
  });

  it('occupancyOf se queda en 100', () => {
    expect(occupancyOf(200, 120)).toBe(100);
    expect(occupancyOf(30, 0)).toBe(0);
  });

  it('las tasas se comparan en puntos y más no-shows es mala noticia', () => {
    const previous = period({
      bookings: { ...period().bookings, noShow: 0 },
    });
    const noShows = bookingKpis(analytics(period(), previous))[2];

    expect(noShows).toMatchObject({ value: '10%', change: 10, unit: 'pts' });
    expect(changeText(noShows)).toBe('+10 pts');
    expect(changeTone(noShows)).toBe('bad');
  });

  it('la ocupación sin horario no se compara', () => {
    const empty = period({
      occupancy: { bookedMinutes: 0, scheduledMinutes: 0 },
    });
    const occupancy = bookingKpis(analytics(period(), empty))[4];

    expect(occupancy).toMatchObject({ value: '25%', change: null });
  });

  it('sin dinero en restaurantes', () => {
    const restaurant = period({ revenue: null });

    expect(revenueKpis(analytics(restaurant, restaurant))).toEqual([]);
  });

  it('lo que se dejó de ganar suma no-shows y cancelaciones', () => {
    const lost = revenueKpis(analytics(period(), period()))[3];

    expect(lost.value).toContain('450');
    expect(lost.change).toBe(0);
    expect(changeTone(lost)).toBe('flat');
  });
});
