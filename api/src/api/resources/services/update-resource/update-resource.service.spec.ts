import type { DataSource } from 'typeorm';

import { ResourceEntity } from '../../../../domain/smart_calendar/entities';
import type { PhotoStorageService } from '../../../../providers/photo-storage';
import { OWNER } from '../../../../testing/fixtures';
import {
  fakeTablesManager,
  insertedSchedule,
} from '../../../../testing/tables-manager.fake';
import { weeklyHoursColumns } from '../../support/table-hours';
import { UpdateResourceService } from './update-resource.service';

const OLD_PHOTO = 'https://fotos.example/businesses/biz-1/resources/vieja.webp';
const NEW_PHOTO = 'https://fotos.example/businesses/biz-1/resources/nueva.webp';

function build() {
  const manager = fakeTablesManager({
    business: weeklyHoursColumns({ weekdays: [2], opens: 780, closes: 1380 }),
    zones: [
      {
        id: 'terraza',
        business_id: 'biz-1',
        name: 'Terraza',
        ...weeklyHoursColumns({ weekdays: [5], opens: 1080, closes: 1320 }),
      },
    ],
    tables: [
      {
        id: 'mesa-1',
        business_id: 'biz-1',
        kind: 'TABLE',
        name: 'Mesa 1',
        photo: OLD_PHOTO,
        zone_id: null,
        plan_x: 2,
        plan_y: 3,
        plan_w: 2,
        plan_h: 2,
        plan_rotation: 0,
        plan_shape: 'SQUARE',
      },
    ],
  });
  const photos = {
    accept: jest.fn(async (value: string | null) => value && NEW_PHOTO),
    remove: jest.fn(async () => undefined),
  };
  // Lecturas fuera de la transacción por `manager`, escrituras dentro de ella.
  const dataSource = {
    manager,
    transaction: manager.transaction,
  } as unknown as DataSource;
  const service = new UpdateResourceService(
    dataSource,
    photos as unknown as PhotoStorageService,
  );

  return { service, manager, photos };
}

describe('UpdateResourceService', () => {
  it('cambia foto y zona a la vez: la mesa toma el horario de su zona', async () => {
    const { service, manager, photos } = build();

    const view = await service.execute(OWNER, 'mesa-1', {
      photo: 'data:image/webp;base64,AAAA',
      zoneId: 'terraza',
    });

    expect(view).toMatchObject({
      photo: NEW_PHOTO,
      zone: { id: 'terraza', name: 'Terraza' },
    });
    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: 'mesa-1',
        weekday: 5,
        start_minute: 1080,
        end_minute: 1320,
      },
    ]);
    // La vieja se borra cuando la nueva ya quedó guardada.
    expect(photos.remove).toHaveBeenCalledWith([OLD_PHOTO]);
  });

  it('al cambiar de zona la mesa sale del plano; renombrarla no la mueve', async () => {
    const { service, manager } = build();
    // La fila que el fake guarda en memoria: el servicio la modifica ahí.
    const [table] = await manager.find(ResourceEntity);

    await service.execute(OWNER, 'mesa-1', { name: 'Mesa ventana' });
    expect(table).toMatchObject({ plan_x: 2, plan_shape: 'SQUARE' });

    await service.execute(OWNER, 'mesa-1', { zoneId: 'terraza' });
    expect(table).toMatchObject({
      plan_x: null,
      plan_y: null,
      plan_w: null,
      plan_h: null,
      plan_rotation: null,
      plan_shape: null,
    });
  });

  it('sin tocar la zona no reescribe horarios, y sin cambiar la foto no borra nada', async () => {
    const { service, manager, photos } = build();

    await service.execute(OWNER, 'mesa-1', { name: 'Mesa ventana' });

    expect(photos.accept).not.toHaveBeenCalled();
    expect(photos.remove).not.toHaveBeenCalled();
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('si la zona no existe no guarda ni borra la foto anterior', async () => {
    const { service, photos } = build();

    await expect(
      service.execute(OWNER, 'mesa-1', {
        photo: 'data:image/webp;base64,AAAA',
        zoneId: 'no-existe',
      }),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NOT_FOUND' });
    expect(photos.remove).not.toHaveBeenCalled();
  });
});
