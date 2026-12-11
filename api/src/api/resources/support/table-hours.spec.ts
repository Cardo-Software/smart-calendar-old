import type { EntityManager } from 'typeorm';

import {
  fakeTablesManager,
  insertedSchedule,
} from '../../../testing/tables-manager.fake';
import {
  parseWeeklyHours,
  readWeeklyHours,
  syncTableSchedules,
  weeklyHoursColumns,
} from './table-hours';

describe('table-hours', () => {
  it('guarda los días como máscara y los lee igual', () => {
    const hours = { weekdays: [0, 2, 6], opens: 780, closes: 1380 };

    expect(weeklyHoursColumns(hours)).toEqual({
      opens_minute: 780,
      closes_minute: 1380,
      open_weekdays: 0b1000101,
    });
    expect(readWeeklyHours(weeklyHoursColumns(hours))).toEqual(hours);
    expect(readWeeklyHours(weeklyHoursColumns(null))).toBeNull();
  });

  it('rechaza un cierre que no va después de la apertura', () => {
    expect(() =>
      parseWeeklyHours({ weekdays: [1], opensAt: '22:00', closesAt: '13:00' }),
    ).toThrow('La hora de cierre debe ser posterior a la de apertura.');
  });

  it('cada mesa toma el horario de su zona, o el del restaurante si la zona no tiene', async () => {
    const manager = fakeTablesManager({
      // Martes, de 13:00 a 23:00.
      business: weeklyHoursColumns({ weekdays: [2], opens: 780, closes: 1380 }),
      zones: [
        // Terraza: sólo viernes, de 18:00 a 22:00.
        {
          id: 'terraza',
          ...weeklyHoursColumns({ weekdays: [5], opens: 1080, closes: 1320 }),
        },
        { id: 'piso-1', ...weeklyHoursColumns(null) },
      ],
      tables: [
        { id: 'mesa-1', zone_id: null },
        { id: 'mesa-2', zone_id: 'terraza' },
        { id: 'mesa-3', zone_id: 'piso-1' },
      ],
    });

    await syncTableSchedules(manager as unknown as EntityManager, 'biz-2');

    expect(manager.delete).toHaveBeenCalledTimes(1);
    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: 'mesa-1',
        weekday: 2,
        start_minute: 780,
        end_minute: 1380,
      },
      {
        resource_id: 'mesa-2',
        weekday: 5,
        start_minute: 1080,
        end_minute: 1320,
      },
      {
        resource_id: 'mesa-3',
        weekday: 2,
        start_minute: 780,
        end_minute: 1380,
      },
    ]);
  });

  it('sin horario del restaurante, las mesas sin zona propia quedan sin horario', async () => {
    const manager = fakeTablesManager({
      business: weeklyHoursColumns(null),
      zones: [],
      tables: [{ id: 'mesa-1', zone_id: null }],
    });

    await syncTableSchedules(manager as unknown as EntityManager, 'biz-2');

    expect(manager.delete).toHaveBeenCalledTimes(1);
    expect(manager.insert).not.toHaveBeenCalled();
  });
});
