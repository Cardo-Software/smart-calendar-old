import { toCalendarDay } from './calendar-day';

/**
 * Convenio de tiempo del SaaS.
 *
 * Las reservas se guardan en DATETIME sin zona: la hora LOCAL DEL NEGOCIO
 * codificada como si fuera UTC (ver calendar-day.ts). Como cada negocio
 * puede estar en un huso distinto, "ahora" hay que calcularlo por negocio:
 * este módulo traduce un instante real a la hora de pared de una zona IANA
 * (`business.timezone`) con el mismo convenio, para poder compararlo con
 * `starts_at`/`ends_at` sin desfases.
 */

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatterCache.get(timeZone);

  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatterCache.set(timeZone, formatter);
  }

  return formatter;
}

/** ¿Es un identificador IANA que el runtime conoce (America/Mexico_City)? */
export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) {
    return false;
  }

  try {
    partsFormatter(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Hora de pared de `instant` en `timeZone`, codificada como UTC (convenio
 * del proyecto). Comparable directamente con las fechas guardadas.
 */
export function wallClockAt(instant: Date, timeZone: string): Date {
  const parts = partsFormatter(timeZone).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? '0');

  return new Date(
    Date.UTC(
      value('year'),
      value('month') - 1,
      value('day'),
      value('hour'),
      value('minute'),
      value('second'),
      instant.getMilliseconds(),
    ),
  );
}

/** Día de calendario (YYYY-MM-DD) que es "hoy" en la zona del negocio. */
export function calendarDayAt(instant: Date, timeZone: string): string {
  return toCalendarDay(wallClockAt(instant, timeZone));
}

/** Minutos transcurridos del día en la zona del negocio. */
export function minuteOfDayAt(instant: Date, timeZone: string): number {
  const wall = wallClockAt(instant, timeZone);

  return wall.getUTCHours() * 60 + wall.getUTCMinutes();
}
