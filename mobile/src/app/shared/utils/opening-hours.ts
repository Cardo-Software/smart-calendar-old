import type { ScheduleEntry } from '../../api/resources.types';

/**
 * El horario de un restaurante es uno solo: abre y cierra a la misma hora
 * todos los días que trabaja. Lo editan en Negocio y lo leen las mesas.
 */

/** Las horas de los desplegables, cada media hora de 00:00 a 23:30. */
export const HOUR_OPTIONS: readonly string[] = Array.from(
  { length: 48 },
  (_, index) =>
    `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 === 0 ? '00' : '30'}`,
);

/** La semana empieza en lunes, como en el calendario de aquí. */
export const WEEK: readonly { weekday: number; label: string }[] = [
  { weekday: 1, label: 'Lunes' },
  { weekday: 2, label: 'Martes' },
  { weekday: 3, label: 'Miércoles' },
  { weekday: 4, label: 'Jueves' },
  { weekday: 5, label: 'Viernes' },
  { weekday: 6, label: 'Sábado' },
  { weekday: 0, label: 'Domingo' },
];

/** El horario en una frase: «Abre de martes a domingo, de 13:00 a 23:30.» */
export function openingHoursSummary(
  weekdays: readonly number[],
  opensAt: string,
  closesAt: string,
): string {
  const open = WEEK.filter((day) => weekdays.includes(day.weekday));

  if (open.length === 0) {
    return 'Cerrado todos los días.';
  }

  const hours = `de ${opensAt} a ${closesAt}`;

  if (open.length === WEEK.length) {
    return `Abre todos los días, ${hours}.`;
  }

  const names = open.map((day) => day.label.toLowerCase());

  if (open.length === 1) {
    const plural = names[0].endsWith('s') ? names[0] : `${names[0]}s`;
    return `Abre sólo los ${plural}, ${hours}.`;
  }

  const first = WEEK.indexOf(open[0]);
  const isRun = open.every((day, index) => WEEK.indexOf(day) === first + index);
  const days =
    isRun && open.length > 2
      ? `de ${names[0]} a ${names[names.length - 1]}`
      : new Intl.ListFormat('es', { type: 'conjunction' }).format(names);

  return `Abre ${days}, ${hours}.`;
}

/**
 * El mismo resumen leído de la copia del horario que guarda una mesa: de la
 * primera apertura al último cierre, los días que tenga.
 */
export function scheduleSummary(schedule: readonly ScheduleEntry[]): string {
  if (schedule.length === 0) {
    return 'Todavía no tiene horario.';
  }

  const opensAt = schedule
    .map((entry) => entry.startTime.slice(0, 5))
    .sort()[0];
  const closesAt = schedule
    .map((entry) => entry.endTime.slice(0, 5))
    .sort()
    .at(-1) as string;

  return openingHoursSummary(
    schedule.map((entry) => entry.weekday),
    opensAt,
    closesAt,
  );
}
