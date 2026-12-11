/**
 * Utilidades de fecha. La API habla en "YYYY-MM-DD" y "HH:MM" en la zona del
 * negocio, así que "hoy" y "ahora" se piden con `nowIn`/`today(timeZone)`:
 * el navegador de quien mira puede estar en otra zona (el dueño en Mazatlán
 * administrando un local de Ciudad de México).
 */

export function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function parseDateString(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);

  return new Date(year, month - 1, day);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);

  return next;
}

/** Domingo de la semana a la que pertenece la fecha, a medianoche local. */
export function startOfWeek(date: Date): Date {
  return addDays(date, -date.getDay());
}

/**
 * "Ahora" en la zona indicada, como un Date cuyos campos locales (año, mes,
 * día, hora...) son los del reloj de pared de esa zona. Sirve para comparar
 * y formatear con las demás utilidades; sin zona, la del navegador.
 */
export function nowIn(timeZone?: string, at: Date = new Date()): Date {
  if (!timeZone) {
    return at;
  }

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(at);
    const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);

    return new Date(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second'),
    );
  } catch {
    // Zona desconocida para este navegador: mejor la local que romper.
    return at;
  }
}

/** "YYYY-MM-DD" de hoy en la zona del negocio (o del navegador si no se da). */
export function today(timeZone?: string): string {
  return toDateString(nowIn(timeZone));
}

/*
 * Fechas y horas como se dicen: "viernes 30 de octubre, 7:00 p. m.". `es` y
 * no `es-MX`, que escribe "p.m." sin el espacio de la ortografía.
 */
const WEEKDAY_FORMAT = new Intl.DateTimeFormat('es', { weekday: 'long' });
const DAY_MONTH_FORMAT = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
/** Espacio que no parte línea: "7:00 p. m." se lee junto. */
const NBSP = String.fromCharCode(0xa0);
const TIME_FORMAT = new Intl.DateTimeFormat('es', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "viernes 30 de octubre" de un "YYYY-MM-DD", sin la coma que Intl pone tras el día. */
export function formatLongDate(day: string): string {
  const date = parseDateString(day);

  return `${WEEKDAY_FORMAT.format(date)} ${DAY_MONTH_FORMAT.format(date)}`;
}

/** "7:00 p. m." de un "HH:MM". Los espacios no separan: la hora no se parte en dos líneas. */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);

  return TIME_FORMAT.format(new Date(2000, 0, 1, hours, minutes)).replace(/\s/g, NBSP);
}

/** "viernes 30 de octubre, 7:00 p. m." */
export function formatDateTime(day: string, time: string): string {
  return `${formatLongDate(day)}, ${formatTime(time)}`;
}

/** Primera letra en mayúscula, para cuando la fecha abre una línea. */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Minutos desde medianoche de una hora "HH:MM". */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
}
