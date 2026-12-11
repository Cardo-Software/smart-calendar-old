/**
 * El backend habla de días naturales en formato YYYY-MM-DD, sin zona horaria.
 * Estas dos funciones son el puente entre ese formato y lo que ve el usuario;
 * las usan tanto reservar como mis citas.
 */

const WEEKDAY_FORMAT = new Intl.DateTimeFormat('es-ES', { weekday: 'long' });

const DAY_MONTH_FORMAT = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
});

const TIME_FORMAT = new Intl.DateTimeFormat('es-ES', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** Espacio que no parte línea: "7:00 p. m." se lee junto. */
const NBSP = String.fromCharCode(0xa0);

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
});

const SHORT_MONTH_FORMAT = new Intl.DateTimeFormat('es-ES', { month: 'short' });

/** Fecha local en YYYY-MM-DD; toISOString la desplazaría a UTC. */
export function toCalendarDay(value: Date): string {
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');

  return `${value.getFullYear()}-${month}-${day}`;
}

/**
 * "martes 15 de septiembre" a partir de un YYYY-MM-DD, como se dice: sin la
 * coma que Intl pone tras el día de la semana.
 */
export function formatLongDate(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const value = new Date(year, month - 1, date);

  return `${WEEKDAY_FORMAT.format(value)} ${DAY_MONTH_FORMAT.format(value)}`;
}

/** "7:00 p. m." a partir de un HH:MM, el reloj de 12 horas de todos los días. */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);

  return TIME_FORMAT.format(new Date(2000, 0, 1, hours, minutes)).replace(
    /\s/g,
    NBSP,
  );
}

/** "martes 15 de septiembre, 7:00 p. m.", el momento de una cita. */
export function formatDateTime(day: string, time: string): string {
  return `${formatLongDate(day)}, ${formatTime(time)}`;
}

/** "18 sep", para cuando no cabe el día entero escrito. */
export function formatShortDate(day: string): string {
  const [year, month, date] = day.split('-').map(Number);

  return SHORT_DATE_FORMAT.format(new Date(year, month - 1, date));
}

/** "sept", el mes solo: la cabecera de la hoja de calendario de una cita. */
export function formatShortMonth(day: string): string {
  const [year, month, date] = day.split('-').map(Number);

  return SHORT_MONTH_FORMAT.format(new Date(year, month - 1, date));
}

/** El día que cae `days` después (o antes, con un negativo) de `day`. */
export function shiftCalendarDay(day: string, days: number): string {
  const [year, month, date] = day.split('-').map(Number);

  return toCalendarDay(new Date(year, month - 1, date + days));
}

/**
 * El día de la semana de un YYYY-MM-DD: 0 = domingo … 6 = sábado, la misma
 * numeración que usa `Date.getDay()` y con la que el backend guarda el
 * horario del barbero. Se parte la cadena a mano porque `new Date('2026-09-17')`
 * se lee como medianoche UTC y en media Europa eso cae en el día anterior.
 */
export function weekdayOf(day: string): number {
  const [year, month, date] = day.split('-').map(Number);

  return new Date(year, month - 1, date).getDay();
}

/** Hoy, en el mismo formato que entiende el backend. */
export function today(): string {
  return toCalendarDay(new Date());
}
