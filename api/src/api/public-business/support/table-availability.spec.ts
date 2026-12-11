import type { Repository } from 'typeorm';

import type {
  ResourceEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../domain/smart_calendar/entities';
import type { GetAvailabilityApi } from '../../availability';
import { unionOfSlots } from '../services/get-table-slots/get-table-slots.service';
import {
  TableAvailabilityReader,
  tableStatusAt,
  type TableAvailability,
} from './table-availability';

const slot = (startTime: string, endTime: string) => ({ startTime, endTime });

function table(id: string, capacity: number | null): ResourceEntity {
  return { id, name: id, capacity } as ResourceEntity;
}

describe('tableStatusAt', () => {
  const availability: TableAvailability = {
    durationMinutes: 90,
    slotsByTable: new Map([['mesa-4', [slot('20:00', '21:30')]]]),
  };

  it('libre si esa hora está entre las suyas', () => {
    expect(tableStatusAt(table('mesa-4', 4), availability, 3, '20:00')).toBe(
      'FREE',
    );
  });

  it('no disponible si a esa hora no está libre o no ofrece el servicio', () => {
    expect(tableStatusAt(table('mesa-4', 4), availability, 3, '20:30')).toBe(
      'UNAVAILABLE',
    );
    expect(tableStatusAt(table('otra', 4), availability, 3, '20:00')).toBe(
      'UNAVAILABLE',
    );
  });

  it('chica si no caben, aunque esté libre; sin capacidad cabe cualquiera', () => {
    expect(tableStatusAt(table('mesa-4', 2), availability, 3, '20:00')).toBe(
      'TOO_SMALL',
    );
    expect(
      tableStatusAt(table('mesa-4', null), availability, 30, '20:00'),
    ).toBe('FREE');
  });
});

describe('unionOfSlots', () => {
  it('cada hora sale una vez y en orden', () => {
    expect(
      unionOfSlots([
        [slot('21:00', '22:30'), slot('19:00', '20:30')],
        [slot('19:00', '20:30'), slot('20:00', '21:30')],
        [],
      ]).map((s) => s.startTime),
    ).toEqual(['19:00', '20:00', '21:00']);
  });
});

describe('TableAvailabilityReader', () => {
  function build(service: Partial<ServiceEntity> | null) {
    const services = {
      findOne: jest.fn(async () => service),
    } as unknown as Repository<ServiceEntity>;
    const links = {
      find: jest.fn(async () => [
        { resource_id: 'mesa-2', service_id: 'srv' },
        { resource_id: 'mesa-6', service_id: 'srv' },
      ]),
    } as unknown as Repository<ResourceServiceEntity>;
    const availability = {
      execute: jest.fn(async (query: { resourceId: string }) => ({
        resourceId: query.resourceId,
        slots: [slot('20:00', '21:30')],
      })),
    };

    return {
      availability,
      reader: new TableAvailabilityReader(
        services,
        links,
        availability as unknown as GetAvailabilityApi,
      ),
    };
  }

  it('sólo pregunta por las mesas que ofrecen el servicio y donde caben', async () => {
    const { reader, availability } = build({ id: 'srv', duration_minutes: 90 });

    const result = await reader.read(
      {
        businessId: 'biz-1',
        serviceId: 'srv',
        date: '2026-11-10',
        partySize: 4,
      },
      [table('mesa-2', 2), table('mesa-6', 6), table('sin-servicio', 8)],
    );

    expect(availability.execute).toHaveBeenCalledTimes(1);
    expect(availability.execute).toHaveBeenCalledWith(
      expect.objectContaining({ resourceId: 'mesa-6', partySize: 4 }),
    );
    expect([...result.slotsByTable.keys()]).toEqual(['mesa-6']);
    expect(result.durationMinutes).toBe(90);
  });

  it('un servicio que no existe responde 404', async () => {
    const { reader } = build(null);

    await expect(
      reader.read(
        {
          businessId: 'biz-1',
          serviceId: 'srv',
          date: '2026-11-10',
          partySize: 2,
        },
        [],
      ),
    ).rejects.toMatchObject({ code: 'SERVICE_NOT_FOUND' });
  });
});
