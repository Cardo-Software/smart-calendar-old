/** Los períodos que se eligen de un toque. */
export type AnalyticsPreset = '7d' | '30d' | '90d' | '12m';

export const PRESET_DAYS: Record<AnalyticsPreset, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '12m': 365,
};

/** Lo mismo que acepta la API. */
export const MAX_RANGE_DAYS = 366;

/** `part` sobre `whole` en porcentaje entero; null si no hay base. */
export function percentOf(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

/** Variación porcentual frente al período anterior; null si antes no hubo nada. */
export function changeOf(current: number, previous: number): number | null {
  return previous === 0 ? null : Math.round(((current - previous) / previous) * 100);
}

/** Ocupación acotada a 100: una reserva puede salirse del horario. */
export function occupancyOf(booked: number, scheduled: number): number {
  return scheduled === 0 ? 0 : Math.min(100, Math.round((booked / scheduled) * 100));
}

/** Días del rango [from, to], inclusivo. */
export function daysBetween(from: string, to: string): number {
  return (
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
  );
}

/** El día `days` antes (o después, si es negativo) de `day`. */
export function shiftDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

/** El rango de un preset, terminando hoy. */
export function presetRange(preset: AnalyticsPreset, today: string): { from: string; to: string } {
  return { from: shiftDay(today, 1 - PRESET_DAYS[preset]), to: today };
}
