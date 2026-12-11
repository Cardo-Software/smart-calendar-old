import type { TableZoneEntity } from '../../../domain/smart_calendar/entities';
import {
  readWeeklyHours,
  toWeeklyHoursView,
  type WeeklyHoursView,
} from '../../resources/support/table-hours';

export interface TableZoneView {
  id: string;
  name: string;
  /** Su propio horario, o null si sigue el del restaurante. */
  hours: WeeklyHoursView | null;
  /** Mesas activas en la zona. */
  tableCount: number;
}

export function toTableZoneView(
  entity: TableZoneEntity,
  tableCount: number,
): TableZoneView {
  const hours = readWeeklyHours(entity);

  return {
    id: entity.id,
    name: entity.name,
    hours: hours ? toWeeklyHoursView(hours) : null,
    tableCount,
  };
}
