import type { Analytics, AnalyticsPeriod } from '../../api/analytics.types';
import { shiftCalendarDay } from '../../shared/utils/calendar-day';
import { formatPrice } from '../../shared/utils/money';

/** Los períodos que se eligen de un toque. */
export type AnalyticsPreset = '7d' | '30d' | '90d' | '12m';

const PRESET_DAYS: Record<AnalyticsPreset, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '12m': 365,
};

/** Una cifra del período, lista para su tarjeta. */
export interface Kpi {
  label: string;
  value: string;
  hint: string | null;
  /** Variación frente al período anterior; null si no hay con qué comparar. */
  change: number | null;
  /** `pts`: puntos porcentuales, para tasas. */
  unit: '%' | 'pts';
  /** Hacia dónde es buena noticia: más no-shows es peor. */
  goodWhen: 'up' | 'down';
}

/** El rango de un preset, terminando `today`. */
export function presetRange(
  preset: AnalyticsPreset,
  today: string,
): { from: string; to: string } {
  return { from: shiftCalendarDay(today, 1 - PRESET_DAYS[preset]), to: today };
}

/** `part` sobre `whole` en porcentaje entero; 0 si no hay base. */
export function percentOf(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

/** Variación porcentual; null si antes no hubo nada. */
export function changeOf(current: number, previous: number): number | null {
  return previous === 0
    ? null
    : Math.round(((current - previous) / previous) * 100);
}

/** Ocupación acotada a 100: una reserva puede salirse del horario. */
export function occupancyOf(booked: number, scheduled: number): number {
  return scheduled === 0
    ? 0
    : Math.min(100, Math.round((booked / scheduled) * 100));
}

function periodOccupancy(period: AnalyticsPeriod): number {
  return occupancyOf(
    period.occupancy.bookedMinutes,
    period.occupancy.scheduledMinutes,
  );
}

function kpi(fields: Partial<Kpi> & Pick<Kpi, 'label' | 'value'>): Kpi {
  return { hint: null, change: null, unit: '%', goodWhen: 'up', ...fields };
}

/** Reservas por estado y ocupación, frente al período anterior. */
export function bookingKpis(data: Analytics): Kpi[] {
  const now = data.current.bookings;
  const before = data.previous.bookings;
  const rateChange = (part: (totals: typeof now) => number) =>
    now.total === 0 || before.total === 0
      ? null
      : percentOf(part(now), now.total) - percentOf(part(before), before.total);

  return [
    kpi({
      label: 'Reservas',
      value: String(now.total),
      change: changeOf(now.total, before.total),
    }),
    kpi({
      label: 'Atendidas',
      value: String(now.completed),
      hint: now.total
        ? `${percentOf(now.completed, now.total)}% del total`
        : null,
      change: changeOf(now.completed, before.completed),
    }),
    kpi({
      label: 'No asistieron',
      value: `${percentOf(now.noShow, now.total)}%`,
      hint: `${now.noShow} reservas`,
      change: rateChange((totals) => totals.noShow),
      unit: 'pts',
      goodWhen: 'down',
    }),
    kpi({
      label: 'Canceladas',
      value: `${percentOf(now.cancelled, now.total)}%`,
      hint: `${now.cancelled} reservas`,
      change: rateChange((totals) => totals.cancelled),
      unit: 'pts',
      goodWhen: 'down',
    }),
    kpi({
      label: 'Ocupación',
      value: `${periodOccupancy(data.current)}%`,
      hint:
        data.current.occupancy.scheduledMinutes === 0
          ? 'Sin horario en el período'
          : null,
      change:
        data.previous.occupancy.scheduledMinutes === 0
          ? null
          : periodOccupancy(data.current) - periodOccupancy(data.previous),
      unit: 'pts',
    }),
  ];
}

/** El dinero del período; vacío en restaurantes. */
export function revenueKpis(data: Analytics): Kpi[] {
  const now = data.current.revenue;
  const before = data.previous.revenue;

  if (!now || !before) {
    return [];
  }

  const lost = now.lostToNoShows + now.lostToCancellations;

  return [
    kpi({
      label: 'Ingresos',
      value: formatPrice(now.earned),
      hint: 'De reservas atendidas',
      change: changeOf(now.earned, before.earned),
    }),
    kpi({
      label: 'Ticket medio',
      value: now.averageTicket === null ? '—' : formatPrice(now.averageTicket),
      change:
        now.averageTicket === null || before.averageTicket === null
          ? null
          : changeOf(now.averageTicket, before.averageTicket),
    }),
    kpi({
      label: 'Por cobrar',
      value: formatPrice(now.expected),
      hint: 'Pendientes y confirmadas',
    }),
    kpi({
      label: 'Se dejó de ganar',
      value: formatPrice(lost),
      hint: `${formatPrice(now.lostToNoShows)} por no-shows`,
      change: changeOf(lost, before.lostToNoShows + before.lostToCancellations),
      goodWhen: 'down',
    }),
  ];
}

/** "+3%", "−2 pts": la variación tal como se lee en la tarjeta. */
export function changeText(item: Kpi): string {
  const change = item.change ?? 0;
  const sign = change > 0 ? '+' : '';

  return item.unit === 'pts' ? `${sign}${change} pts` : `${sign}${change}%`;
}

/** Si la variación es buena, mala o ninguna. */
export function changeTone(item: Kpi): 'good' | 'bad' | 'flat' {
  const change = item.change ?? 0;

  if (change === 0) {
    return 'flat';
  }

  return (item.goodWhen === 'up') === change > 0 ? 'good' : 'bad';
}
