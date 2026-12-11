/**
 * El horario de un restaurante: una hora de apertura y una de cierre, iguales
 * todos los días que abre. Las mesas no tienen horario propio: abren cuando
 * abre el restaurante.
 */
export interface OpeningHours {
  /** 0 = domingo ... 6 = sábado. */
  weekdays: number[];
  /** HH:MM, o null si todavía no tiene horario. */
  opensAt: string | null;
  closesAt: string | null;
  /** Cuántas mesas lo comparten; sin mesas no hay dónde guardarlo. */
  tableCount: number;
}

export interface OpeningHoursPayload {
  weekdays: number[];
  opensAt: string;
  closesAt: string;
}

/** Las horas de los desplegables, cada media hora de 00:00 a 23:30. */
export const HOUR_OPTIONS: readonly string[] = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, '0');
  return `${hours}:${index % 2 === 0 ? '00' : '30'}`;
});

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

/**
 * El resumen leído de la copia del horario que guarda una mesa: de la primera
 * apertura al último cierre, los días que tenga.
 */
export function scheduleSummary(
  schedule: readonly { weekday: number; startTime: string; endTime: string }[],
): string {
  if (schedule.length === 0) {
    return 'Todavía no tiene horario.';
  }

  const opensAt = schedule.map((entry) => entry.startTime.slice(0, 5)).sort()[0];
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
  const first = WEEK.indexOf(open[0]);
  const isRun = open.every((day, index) => WEEK.indexOf(day) === first + index);

  if (open.length === 1) {
    const plural = names[0].endsWith('s') ? names[0] : `${names[0]}s`;
    return `Abre sólo los ${plural}, ${hours}.`;
  }

  const days =
    isRun && open.length > 2
      ? `de ${names[0]} a ${names[names.length - 1]}`
      : new Intl.ListFormat('es', { type: 'conjunction' }).format(names);

  return `Abre ${days}, ${hours}.`;
}
