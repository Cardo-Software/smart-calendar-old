import { EntityManager, In, IsNull } from 'typeorm';

import {
  BusinessEntity,
  ResourceEntity,
  ResourceKind,
  ResourceScheduleEntity,
  TableZoneEntity,
} from '../../../domain/smart_calendar/entities';
import { BusinessRuleException, ErrorCode } from '../../common/exceptions';
import { formatDayTime, parseDayTime } from '../../common/time';

/**
 * Las mesas no tienen horario propio: abren cuando abre su zona, si la zona
 * tiene horario, o si no cuando abre el restaurante. Los originales viven en
 * `business` y `table_zone`; cada mesa guarda una copia en
 * `resource_schedule` (así la disponibilidad no distingue entre una mesa y un
 * profesional), que se reescribe entera cada vez que algo de esto cambia.
 */

/** Una apertura y un cierre, iguales todos los días que abre. */
export interface WeeklyHours {
  /** 0 = domingo ... 6 = sábado, ordenados. */
  weekdays: number[];
  opens: number;
  closes: number;
}

/** El horario como lo guardan `business` y `table_zone`. */
export interface WeeklyHoursColumns {
  opens_minute: number | null;
  closes_minute: number | null;
  open_weekdays: number | null;
}

/** El horario como viaja por la API. */
export interface WeeklyHoursView {
  weekdays: number[];
  opensAt: string;
  closesAt: string;
}

/** Lo que manda el cliente: HH:MM y los días. */
export interface WeeklyHoursCommand {
  weekdays: number[];
  opensAt: string;
  closesAt: string;
}

/** Valida y pasa a minutos. Se comprueba aunque no abra ningún día. */
export function parseWeeklyHours(command: WeeklyHoursCommand): WeeklyHours {
  const opens = parseDayTime(command.opensAt);
  const closes = parseDayTime(command.closesAt);

  if (opens >= closes) {
    throw new BusinessRuleException(
      ErrorCode.SCHEDULE_ENTRY_INVERTED,
      'La hora de cierre debe ser posterior a la de apertura.',
    );
  }

  return {
    weekdays: [...new Set(command.weekdays)].sort((a, b) => a - b),
    opens,
    closes,
  };
}

export function readWeeklyHours(
  columns: WeeklyHoursColumns,
): WeeklyHours | null {
  if (columns.opens_minute === null || columns.closes_minute === null) {
    return null;
  }

  const mask = columns.open_weekdays ?? 0;

  return {
    weekdays: [0, 1, 2, 3, 4, 5, 6].filter((day) => (mask & (1 << day)) !== 0),
    opens: columns.opens_minute,
    closes: columns.closes_minute,
  };
}

export function weeklyHoursColumns(
  hours: WeeklyHours | null,
): WeeklyHoursColumns {
  if (!hours) {
    return { opens_minute: null, closes_minute: null, open_weekdays: null };
  }

  return {
    opens_minute: hours.opens,
    closes_minute: hours.closes,
    open_weekdays: hours.weekdays.reduce((mask, day) => mask | (1 << day), 0),
  };
}

export function toWeeklyHoursView(hours: WeeklyHours): WeeklyHoursView {
  return {
    weekdays: hours.weekdays,
    opensAt: formatDayTime(hours.opens),
    closesAt: formatDayTime(hours.closes),
  };
}

/** Mesas activas del negocio, de la más antigua a la más nueva. */
export function findActiveTables(
  manager: EntityManager,
  businessId: string,
): Promise<ResourceEntity[]> {
  return manager.find(ResourceEntity, {
    where: {
      business_id: businessId,
      kind: ResourceKind.TABLE,
      archived_at: IsNull(),
    },
    order: { created_at: 'ASC' },
  });
}

/**
 * Reescribe la copia del horario en cada mesa activa: el de su zona si la
 * zona tiene uno, si no el del restaurante. Va dentro de la transacción de
 * quien cambió algo, para que nadie vea las mesas a medio escribir.
 */
export async function syncTableSchedules(
  manager: EntityManager,
  businessId: string,
): Promise<void> {
  const [business, zones, tables] = await Promise.all([
    manager.findOne(BusinessEntity, { where: { id: businessId } }),
    manager.find(TableZoneEntity, { where: { business_id: businessId } }),
    findActiveTables(manager, businessId),
  ]);

  if (tables.length === 0) {
    return;
  }

  const restaurant = business ? readWeeklyHours(business) : null;
  const zoneHours = new Map(
    zones.map((zone) => [zone.id, readWeeklyHours(zone)]),
  );

  const rows = tables.flatMap((table) => {
    const hours =
      (table.zone_id ? zoneHours.get(table.zone_id) : null) ?? restaurant;

    return (hours?.weekdays ?? []).map((weekday) => ({
      resource_id: table.id,
      weekday,
      start_minute: hours!.opens,
      end_minute: hours!.closes,
    }));
  });

  await manager.delete(ResourceScheduleEntity, {
    resource_id: In(tables.map((table) => table.id)),
  });

  if (rows.length > 0) {
    await manager.insert(ResourceScheduleEntity, rows);
  }
}
