/** Tramo en minutos desde medianoche; `end` es exclusivo. */
export interface Interval {
  startMinute: number;
  endMinute: number;
}

/** Une los tramos que se tocan o solapan, ya ordenados por inicio. */
function merge(intervals: readonly Interval[]): Interval[] {
  const sorted = [...intervals].sort((a, b) => a.startMinute - b.startMinute);
  const merged: Interval[] = [];

  for (const interval of sorted) {
    const last = merged[merged.length - 1];

    if (last && interval.startMinute <= last.endMinute) {
      last.endMinute = Math.max(last.endMinute, interval.endMinute);
      continue;
    }

    merged.push({ ...interval });
  }

  return merged;
}

/**
 * Resta los tramos ocupados a los de trabajo y devuelve los huecos libres.
 */
export function freeIntervals(
  windows: readonly Interval[],
  busy: readonly Interval[],
): Interval[] {
  const blocked = merge(busy);
  const free: Interval[] = [];

  for (const window of merge(windows)) {
    let cursor = window.startMinute;

    for (const block of blocked) {
      if (block.endMinute <= cursor || block.startMinute >= window.endMinute) {
        continue;
      }

      if (block.startMinute > cursor) {
        free.push({ startMinute: cursor, endMinute: block.startMinute });
      }

      cursor = Math.max(cursor, block.endMinute);
    }

    if (cursor < window.endMinute) {
      free.push({ startMinute: cursor, endMinute: window.endMinute });
    }
  }

  return free;
}

/**
 * Horas de inicio en las que cabe el servicio.
 *
 * No hay rejilla fija de bloques: dentro de cada hueco libre las horas
 * avanzan de `durationMinutes` en `durationMinutes` desde el principio del
 * hueco. Así, tras una cita que acaba a las 09:45, la siguiente opción es
 * 09:45 y no las 10:00 — la agenda queda compacta.
 *
 * @param notBeforeMinute descarta horas ya pasadas cuando la fecha es hoy.
 */
export function availableStartMinutes(
  windows: readonly Interval[],
  busy: readonly Interval[],
  durationMinutes: number,
  notBeforeMinute = 0,
): number[] {
  if (durationMinutes <= 0) {
    throw new Error(`Duración inválida: ${durationMinutes}.`);
  }

  const starts: number[] = [];

  for (const gap of freeIntervals(windows, busy)) {
    const from = Math.max(gap.startMinute, notBeforeMinute);

    for (
      let start = from;
      start + durationMinutes <= gap.endMinute;
      start += durationMinutes
    ) {
      starts.push(start);
    }
  }

  return starts.sort((a, b) => a - b);
}
