import {
  toWeeklyHoursView,
  type WeeklyHours,
} from '../../resources/support/table-hours';

export interface OpeningHoursView {
  /** Los días que abre, 0 = domingo ... 6 = sábado. */
  weekdays: number[];
  /** HH:MM, o null si todavía no tiene horario. */
  opensAt: string | null;
  closesAt: string | null;
  /** Cuántas mesas lo usan; sin mesas todavía no se pide. */
  tableCount: number;
}

export function toOpeningHoursView(
  hours: WeeklyHours | null,
  tableCount: number,
): OpeningHoursView {
  if (!hours) {
    return { weekdays: [], opensAt: null, closesAt: null, tableCount };
  }

  return { ...toWeeklyHoursView(hours), tableCount };
}
