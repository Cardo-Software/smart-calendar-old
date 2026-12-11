import { BusinessRuleException, ErrorCode } from '../../common/exceptions';
import { parseDayTime } from '../../common/time';

/** Entrada tal como llega del DTO, ya validada en formato pero no en lógica. */
export interface RawScheduleEntry {
  weekday: number;
  startTime: string;
  endTime: string;
}

/** Tramo en minutos desde medianoche, listo para persistir. */
export interface ScheduleEntry {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

/**
 * Traduce el horario a minutos y comprueba las reglas que el DTO no puede:
 * que cada tramo avance en el tiempo y que no se pisen entre sí.
 *
 * Un mismo día admite varios tramos (turno partido) siempre que no solapen.
 */
export function toValidatedSchedule(
  entries: readonly RawScheduleEntry[],
): ScheduleEntry[] {
  const parsed = entries.map((entry) => ({
    weekday: entry.weekday,
    startMinute: parseDayTime(entry.startTime),
    endMinute: parseDayTime(entry.endTime),
  }));

  for (const entry of parsed) {
    if (entry.startMinute >= entry.endMinute) {
      throw new BusinessRuleException(
        ErrorCode.SCHEDULE_ENTRY_INVERTED,
        'La hora de fin debe ser posterior a la de inicio.',
        { weekday: entry.weekday },
      );
    }
  }

  const byWeekday = new Map<number, ScheduleEntry[]>();

  for (const entry of parsed) {
    const bucket = byWeekday.get(entry.weekday) ?? [];
    bucket.push(entry);
    byWeekday.set(entry.weekday, bucket);
  }

  for (const [weekday, bucket] of byWeekday) {
    bucket.sort((a, b) => a.startMinute - b.startMinute);

    for (let index = 1; index < bucket.length; index += 1) {
      if (bucket[index].startMinute < bucket[index - 1].endMinute) {
        throw new BusinessRuleException(
          ErrorCode.SCHEDULE_ENTRIES_OVERLAP,
          'Hay tramos de horario que se solapan en el mismo día.',
          { weekday },
        );
      }
    }
  }

  return parsed.sort(
    (a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute,
  );
}
