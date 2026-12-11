import { MINUTES_PER_DAY } from './day-time';

/** Fecha de calendario en formato ISO corto, p. ej. "2026-09-05". */
export const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Convenio de tiempo del proyecto — importante.
 *
 * Las reservas se guardan en columnas DATETIME de MySQL, que no llevan zona
 * horaria. Se codifica la hora LOCAL DEL NEGOCIO como si fuera UTC: una
 * reserva de las 09:00 se guarda como 09:00 y se lee como 09:00, sin que el
 * huso del servidor la desplace.
 *
 * Cada negocio declara su zona IANA en `business.timezone`; "ahora" se
 * calcula por negocio con `wallClockAt()` (wall-clock.ts) usando este mismo
 * convenio, así que todas las comparaciones son entre valores codificados
 * igual.
 */
function parseParts(day: string): {
  year: number;
  month: number;
  date: number;
} {
  if (!CALENDAR_DAY_PATTERN.test(day)) {
    throw new Error(`Fecha inválida: "${day}". Formato esperado YYYY-MM-DD.`);
  }

  const [year, month, date] = day.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, date));

  // Descarta fechas que existen en el formato pero no en el calendario,
  // como 2026-02-30, que Date normalizaría en silencio a marzo.
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== date
  ) {
    throw new Error(`Fecha inexistente: "${day}".`);
  }

  return { year, month, date };
}

/**
 * ¿Es una fecha de calendario real? Comprueba formato Y existencia: el regex
 * por sí solo acepta "2026-02-30".
 */
export function isCalendarDay(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  try {
    parseParts(value);
    return true;
  } catch {
    return false;
  }
}

/** Instante que corresponde a `minuteOfDay` minutos tras medianoche de `day`. */
export function toInstant(day: string, minuteOfDay: number): Date {
  if (
    !Number.isInteger(minuteOfDay) ||
    minuteOfDay < 0 ||
    minuteOfDay > MINUTES_PER_DAY
  ) {
    throw new Error(`Minutos fuera de rango: ${minuteOfDay}.`);
  }

  const { year, month, date } = parseParts(day);

  return new Date(Date.UTC(year, month - 1, date, 0, minuteOfDay));
}

/** Minutos desde medianoche de un instante guardado. */
export function minuteOfDay(instant: Date): number {
  return instant.getUTCHours() * 60 + instant.getUTCMinutes();
}

export function toCalendarDay(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado, igual que Date.getDay(). */
export function weekdayOf(day: string): number {
  return toInstant(day, 0).getUTCDay();
}

/** `day` desplazado `deltaDays` (negativo hacia atrás), como fecha de calendario. */
export function addDays(day: string, deltaDays: number): string {
  const { year, month, date } = parseParts(day);

  return toCalendarDay(new Date(Date.UTC(year, month - 1, date + deltaDays)));
}

/** Rango semiabierto [inicio, finExclusivo) que cubre el día completo. */
export function dayBounds(day: string): { start: Date; endExclusive: Date } {
  return {
    start: toInstant(day, 0),
    endExclusive: toInstant(day, MINUTES_PER_DAY),
  };
}
