import type { DataSource } from 'typeorm';

import { OWNER } from '../../../../testing/fixtures';
import {
  fakeTablesManager,
  insertedSchedule,
  type TablesState,
} from '../../../../testing/tables-manager.fake';
import { weeklyHoursColumns } from '../../../resources/support/table-hours';
import { ReplaceOpeningHoursService } from './replace-opening-hours.service';

function build(state: Partial<TablesState> = {}) {
  const manager = fakeTablesManager({
    business: weeklyHoursColumns(null),
    zones: [],
    tables: [],
    ...state,
  });
  const dataSource = manager as unknown as DataSource;

  return { service: new ReplaceOpeningHoursService(dataSource), manager };
}

describe('ReplaceOpeningHoursService', () => {
  it('lo guarda en el negocio y pone la misma apertura y cierre a todas las mesas', async () => {
    const { service, manager } = build({
      tables: [
        { id: 'mesa-1', zone_id: null },
        { id: 'mesa-2', zone_id: null },
      ],
    });

    const view = await service.execute(OWNER, {
      weekdays: [3, 2],
      opensAt: '13:00',
      closesAt: '23:30',
    });

    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      { id: 'biz-1' },
      { opens_minute: 780, closes_minute: 1410, open_weekdays: 0b1100 },
    );
    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: 'mesa-1',
        weekday: 2,
        start_minute: 780,
        end_minute: 1410,
      },
      {
        resource_id: 'mesa-1',
        weekday: 3,
        start_minute: 780,
        end_minute: 1410,
      },
      {
        resource_id: 'mesa-2',
        weekday: 2,
        start_minute: 780,
        end_minute: 1410,
      },
      {
        resource_id: 'mesa-2',
        weekday: 3,
        start_minute: 780,
        end_minute: 1410,
      },
    ]);
    expect(view).toEqual({
      weekdays: [2, 3],
      opensAt: '13:00',
      closesAt: '23:30',
      tableCount: 2,
    });
  });

  it('no toca las mesas de una zona con horario propio', async () => {
    const { service, manager } = build({
      zones: [
        {
          id: 'terraza',
          ...weeklyHoursColumns({ weekdays: [5], opens: 1080, closes: 1320 }),
        },
      ],
      tables: [
        { id: 'mesa-1', zone_id: null },
        { id: 'mesa-2', zone_id: 'terraza' },
      ],
    });

    await service.execute(OWNER, {
      weekdays: [2],
      opensAt: '13:00',
      closesAt: '23:30',
    });

    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: 'mesa-1',
        weekday: 2,
        start_minute: 780,
        end_minute: 1410,
      },
      {
        resource_id: 'mesa-2',
        weekday: 5,
        start_minute: 1080,
        end_minute: 1320,
      },
    ]);
  });

  it('sin días deja cerrado el restaurante', async () => {
    const { service, manager } = build({
      tables: [{ id: 'mesa-1', zone_id: null }],
    });

    const view = await service.execute(OWNER, {
      weekdays: [],
      opensAt: '13:00',
      closesAt: '23:30',
    });

    expect(manager.delete).toHaveBeenCalledTimes(1);
    expect(manager.insert).not.toHaveBeenCalled();
    expect(view.weekdays).toEqual([]);
  });

  it('rechaza un cierre que no va después de la apertura', async () => {
    const { service, manager } = build({
      tables: [{ id: 'mesa-1', zone_id: null }],
    });

    await expect(
      service.execute(OWNER, {
        weekdays: [1],
        opensAt: '23:00',
        closesAt: '13:00',
      }),
    ).rejects.toMatchObject({ code: 'SCHEDULE_ENTRY_INVERTED' });
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('sin mesas todavía no se pide', async () => {
    const { service } = build();

    await expect(
      service.execute(OWNER, {
        weekdays: [1],
        opensAt: '13:00',
        closesAt: '23:30',
      }),
    ).rejects.toMatchObject({ code: 'OPENING_HOURS_NEED_TABLES' });
  });
});
