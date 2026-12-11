import type { Repository } from 'typeorm';

import type {
  BusinessRecord,
  GetBusinessByIdAdapterApi,
} from '../../../../domain/smart_calendar/adapters/business';
import type {
  BookingEntity,
  ResourceEntity,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import { BUSINESS, RESTAURANT } from '../../../../testing/fixtures';
import { GetAvailabilityService } from './get-availability.service';

/** 2026-09-20 es domingo (weekday 0). "Ahora": 2026-09-14 12:07 en México. */
const NOW = new Date('2026-09-14T18:07:00.000Z');

interface Setup {
  business?: BusinessRecord;
  resource?: Partial<ResourceEntity> | null;
  service?: Partial<ServiceEntity> | null;
  offered?: boolean;
  windows?: { weekday: number; start_minute: number; end_minute: number }[];
  busy?: { starts_at: Date; ends_at: Date }[];
}

function build(setup: Setup = {}) {
  const resource =
    setup.resource === undefined
      ? { id: 'res-1', kind: 'STAFF', capacity: null }
      : setup.resource;
  const service =
    setup.service === undefined
      ? { id: 'svc-1', duration_minutes: 45 }
      : setup.service;
  const windows = setup.windows ?? [
    { weekday: 0, start_minute: 9 * 60, end_minute: 12 * 60 },
  ];

  const resources = {
    findOne: jest.fn(async () => resource),
  } as unknown as Repository<ResourceEntity>;
  const services = {
    findOne: jest.fn(async () => service),
  } as unknown as Repository<ServiceEntity>;
  const links = {
    existsBy: jest.fn(async () => setup.offered ?? true),
  } as unknown as Repository<ResourceServiceEntity>;
  const schedules = {
    find: jest.fn(async ({ where }: { where: { weekday: number } }) =>
      windows.filter((window) => window.weekday === where.weekday),
    ),
  } as unknown as Repository<ResourceScheduleEntity>;
  const bookings = {
    find: jest.fn(async () => setup.busy ?? []),
  } as unknown as Repository<BookingEntity>;
  const businesses = {
    execute: jest.fn(async () => setup.business ?? BUSINESS),
  } as unknown as GetBusinessByIdAdapterApi;
  const clock = new ClockService();
  jest.spyOn(clock, 'now').mockReturnValue(NOW);

  return new GetAvailabilityService(
    resources,
    services,
    links,
    schedules,
    bookings,
    businesses,
    clock,
  );
}

const query = {
  businessId: 'biz-1',
  resourceId: 'res-1',
  serviceId: 'svc-1',
  date: '2026-09-20',
};

describe('GetAvailabilityService', () => {
  it('ofrece horas cada `duration` dentro del horario del día, restando lo ocupado', async () => {
    const service = build({
      busy: [
        {
          starts_at: new Date('2026-09-20T09:45:00.000Z'),
          ends_at: new Date('2026-09-20T10:30:00.000Z'),
        },
      ],
    });

    const view = await service.execute(query);

    expect(view.durationMinutes).toBe(45);
    // 09:00 cabe; 09:45-10:30 ocupado; a partir de 10:30: 10:30 y 11:15.
    expect(view.slots.map((slot) => slot.startTime)).toEqual([
      '09:00',
      '10:30',
      '11:15',
    ]);
    expect(view.slots[0]).toEqual({ startTime: '09:00', endTime: '09:45' });
  });

  it('un día en que el recurso no trabaja no tiene huecos', async () => {
    const service = build({
      windows: [{ weekday: 1, start_minute: 540, end_minute: 720 }],
    });

    expect((await service.execute(query)).slots).toEqual([]);
  });

  it('hoy sólo ofrece a partir de la hora actual del negocio, y ayer nada', async () => {
    const service = build({
      windows: [{ weekday: 1, start_minute: 9 * 60, end_minute: 14 * 60 }],
    });

    // 2026-09-14 es lunes; son las 12:07 en México: arranca en el cuarto
    // de hora siguiente (12:15), nunca en un minuto suelto.
    const today = await service.execute({ ...query, date: '2026-09-14' });
    expect(today.slots.map((slot) => slot.startTime)).toEqual([
      '12:15',
      '13:00',
    ]);

    const service2 = build({
      windows: [{ weekday: 0, start_minute: 540, end_minute: 720 }],
    });
    expect(
      (await service2.execute({ ...query, date: '2026-09-13' })).slots,
    ).toEqual([]);
  });

  it('404 si el recurso o el servicio no son del negocio', async () => {
    await expect(
      build({ resource: null }).execute(query),
    ).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });
    await expect(build({ service: null }).execute(query)).rejects.toMatchObject(
      {
        code: 'SERVICE_NOT_FOUND',
      },
    );
  });

  it('422 si el recurso no ofrece ese servicio', async () => {
    await expect(
      build({ offered: false }).execute(query),
    ).rejects.toMatchObject({
      code: 'RESOURCE_DOES_NOT_OFFER_SERVICE',
    });
  });

  it('en un restaurante una mesa pequeña rechaza un grupo grande', async () => {
    const service = build({
      business: RESTAURANT,
      resource: { id: 'res-1', kind: 'TABLE', capacity: 2 },
    });

    await expect(
      service.execute({ ...query, partySize: 4 }),
    ).rejects.toMatchObject({
      code: 'PARTY_SIZE_EXCEEDS_CAPACITY',
    });
    expect(
      (await service.execute({ ...query, partySize: 2 })).slots.length,
    ).toBeGreaterThan(0);
  });

  it('una reserva que cruza la medianoche se recorta al día consultado', async () => {
    const service = build({
      windows: [{ weekday: 0, start_minute: 0, end_minute: 120 }],
      busy: [
        {
          starts_at: new Date('2026-09-19T23:30:00.000Z'),
          ends_at: new Date('2026-09-20T00:45:00.000Z'),
        },
      ],
    });

    expect(
      (await service.execute(query)).slots.map((slot) => slot.startTime),
    ).toEqual(['00:45']);
  });
});
