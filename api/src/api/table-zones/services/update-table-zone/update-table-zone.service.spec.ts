import type { DataSource } from 'typeorm';

import { OWNER } from '../../../../testing/fixtures';
import {
  fakeTablesManager,
  insertedSchedule,
} from '../../../../testing/tables-manager.fake';
import { weeklyHoursColumns } from '../../../resources/support/table-hours';
import { CreateTableZoneService } from '../create-table-zone/create-table-zone.service';
import { DeleteTableZoneService } from '../delete-table-zone/delete-table-zone.service';
import { UpdateTableZoneService } from './update-table-zone.service';

/** Restaurante abierto los martes de 13:00 a 23:00, con una mesa en la terraza. */
function build() {
  const manager = fakeTablesManager({
    business: weeklyHoursColumns({ weekdays: [2], opens: 780, closes: 1380 }),
    zones: [
      {
        id: 'terraza',
        business_id: 'biz-1',
        name: 'Terraza',
        ...weeklyHoursColumns(null),
      },
    ],
    tables: [
      { id: 'mesa-1', zone_id: null },
      {
        id: 'mesa-2',
        zone_id: 'terraza',
        plan_x: 3,
        plan_y: 2,
        plan_w: 2,
        plan_h: 2,
        plan_rotation: 0,
        plan_shape: 'ROUND',
      },
    ],
  });
  const dataSource = manager as unknown as DataSource;

  return {
    manager,
    create: new CreateTableZoneService(dataSource),
    update: new UpdateTableZoneService(dataSource),
    remove: new DeleteTableZoneService(dataSource),
  };
}

describe('Zonas de las mesas', () => {
  it('una zona nueva no trae horario: sigue el del restaurante', async () => {
    const { create } = build();

    const view = await create.execute(OWNER, { name: 'Primer piso' });

    expect(view).toMatchObject({
      name: 'Primer piso',
      hours: null,
      tableCount: 0,
    });
  });

  it('no deja repetir un nombre, sin importar mayúsculas', async () => {
    const { create, update } = build();

    await expect(
      create.execute(OWNER, { name: 'terraza' }),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NAME_TAKEN' });

    await create.execute(OWNER, { name: 'Primer piso' });
    await expect(
      update.execute(OWNER, 'terraza', { name: 'PRIMER PISO' }),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NAME_TAKEN' });
  });

  it('con horario propio sus mesas lo toman; sin él vuelven al del restaurante', async () => {
    const { update, manager } = build();

    const view = await update.execute(OWNER, 'terraza', {
      hours: { weekdays: [5, 6], opensAt: '18:00', closesAt: '22:00' },
    });

    expect(view).toMatchObject({
      hours: { weekdays: [5, 6], opensAt: '18:00', closesAt: '22:00' },
      tableCount: 1,
    });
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
        resource_id: 'mesa-2',
        weekday: 6,
        start_minute: 1080,
        end_minute: 1320,
      },
    ]);

    await update.execute(OWNER, 'terraza', { hours: null });

    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: 'mesa-1',
        weekday: 2,
        start_minute: 780,
        end_minute: 1380,
      },
      {
        resource_id: 'mesa-2',
        weekday: 2,
        start_minute: 780,
        end_minute: 1380,
      },
    ]);
  });

  it('renombrar no reescribe horarios', async () => {
    const { update, manager } = build();

    const view = await update.execute(OWNER, 'terraza', { name: 'Patio' });

    expect(view.name).toBe('Patio');
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('borrar la zona deja sus mesas sin zona y con el horario del restaurante', async () => {
    const { remove, update, manager } = build();
    await update.execute(OWNER, 'terraza', {
      hours: { weekdays: [5], opensAt: '18:00', closesAt: '22:00' },
    });

    await remove.execute(OWNER, 'terraza');

    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: 'mesa-1',
        weekday: 2,
        start_minute: 780,
        end_minute: 1380,
      },
      {
        resource_id: 'mesa-2',
        weekday: 2,
        start_minute: 780,
        end_minute: 1380,
      },
    ]);
    // Sus coordenadas eran del plano de la terraza: sale del plano.
    expect(manager.update).toHaveBeenCalledWith(
      expect.anything(),
      { business_id: 'biz-1', zone_id: 'terraza' },
      expect.objectContaining({
        zone_id: null,
        plan_x: null,
        plan_shape: null,
      }),
    );
    await expect(remove.execute(OWNER, 'terraza')).rejects.toMatchObject({
      code: 'TABLE_ZONE_NOT_FOUND',
    });
  });
});
