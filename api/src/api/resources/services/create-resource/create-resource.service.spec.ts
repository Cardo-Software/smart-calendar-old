import type { Repository } from 'typeorm';

import type { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { ResourceEntity } from '../../../../domain/smart_calendar/entities';
import { BUSINESS, OWNER, RESTAURANT } from '../../../../testing/fixtures';
import {
  fakeTablesManager,
  insertedSchedule,
  type TablesState,
} from '../../../../testing/tables-manager.fake';
import { weeklyHoursColumns } from '../../support/table-hours';
import { CreateResourceService } from './create-resource.service';

const IN_RESTAURANT = { ...OWNER, businessId: 'biz-2' };

function build(business = BUSINESS, state: Partial<TablesState> = {}) {
  const manager = fakeTablesManager({
    business: weeklyHoursColumns(null),
    zones: [],
    tables: [],
    ...state,
  });
  const resources = { manager } as unknown as Repository<ResourceEntity>;
  const businesses = {
    execute: jest.fn(async () => business),
  } as unknown as GetBusinessByIdAdapterApi;

  return {
    service: new CreateResourceService(resources, businesses),
    manager,
  };
}

describe('CreateResourceService', () => {
  it('en una estética el recurso es STAFF sin capacidad, dentro del tenant del actor', async () => {
    const { service, manager } = build();

    const view = await service.execute(OWNER, {
      name: 'Ana Torres',
      description: 'Colorista',
    });

    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        business_id: 'biz-1',
        kind: 'STAFF',
        capacity: null,
        zone_id: null,
      }),
    );
    expect(view).toMatchObject({
      name: 'Ana Torres',
      kind: 'STAFF',
      zone: null,
    });
  });

  it('en un restaurante el recurso es TABLE y exige capacidad', async () => {
    const { service, manager } = build(RESTAURANT);

    await expect(
      service.execute(IN_RESTAURANT, { name: 'Mesa 1' }),
    ).rejects.toMatchObject({
      code: 'RESOURCE_CAPACITY_REQUIRED',
    });

    await service.execute(IN_RESTAURANT, { name: 'Mesa 1', capacity: 4 });

    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'TABLE', capacity: 4 }),
    );
  });

  it('una mesa nueva sin zona abre cuando abre el restaurante', async () => {
    const { service, manager } = build(RESTAURANT, {
      business: weeklyHoursColumns({
        weekdays: [2, 3],
        opens: 780,
        closes: 1410,
      }),
      tables: [{ id: 'mesa-1', zone_id: null }],
    });

    const view = await service.execute(IN_RESTAURANT, {
      name: 'Mesa 2',
      capacity: 4,
    });

    expect(insertedSchedule(manager)).toEqual(
      expect.arrayContaining([
        {
          resource_id: view.id,
          weekday: 2,
          start_minute: 780,
          end_minute: 1410,
        },
        {
          resource_id: view.id,
          weekday: 3,
          start_minute: 780,
          end_minute: 1410,
        },
      ]),
    );
  });

  it('en una zona con horario propio abre cuando abre la zona', async () => {
    const { service, manager } = build(RESTAURANT, {
      business: weeklyHoursColumns({ weekdays: [2], opens: 780, closes: 1410 }),
      zones: [
        {
          id: 'terraza',
          business_id: 'biz-2',
          name: 'Terraza',
          ...weeklyHoursColumns({ weekdays: [5], opens: 1080, closes: 1320 }),
        },
      ],
    });

    const view = await service.execute(IN_RESTAURANT, {
      name: 'Mesa T1',
      capacity: 2,
      zoneId: 'terraza',
    });

    expect(view.zone).toEqual({ id: 'terraza', name: 'Terraza' });
    expect(insertedSchedule(manager)).toEqual([
      {
        resource_id: view.id,
        weekday: 5,
        start_minute: 1080,
        end_minute: 1320,
      },
    ]);
  });

  it('sólo las mesas van en una zona, y la zona tiene que existir', async () => {
    const salon = build();
    await expect(
      salon.service.execute(OWNER, { name: 'Ana Torres', zoneId: 'terraza' }),
    ).rejects.toMatchObject({ code: 'RELATED_RESOURCE_INVALID' });

    const restaurant = build(RESTAURANT);
    await expect(
      restaurant.service.execute(IN_RESTAURANT, {
        name: 'Mesa 1',
        capacity: 2,
        zoneId: 'no-existe',
      }),
    ).rejects.toMatchObject({ code: 'TABLE_ZONE_NOT_FOUND' });
  });

  it('un profesional no toca horarios de mesas', async () => {
    const { service, manager } = build();

    await service.execute(OWNER, { name: 'Ana Torres' });

    expect(manager.delete).not.toHaveBeenCalled();
    expect(manager.insert).not.toHaveBeenCalled();
  });

  it('permite forzar el tipo (una sala en un spa) si trae capacidad', async () => {
    const { service, manager } = build();

    await service.execute(OWNER, {
      name: 'Cabina 2',
      kind: 'ROOM',
      capacity: 1,
    });

    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'ROOM', capacity: 1 }),
    );
  });
});
