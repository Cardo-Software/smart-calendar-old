import type { GetAvailabilityQuery } from '../../availability';
import { BusinessRuleException, ErrorCode } from '../../common/exceptions';
import type { AssistantCatalog } from './business-context';
import { BookingAssistantTools, type ProposeInput } from './assistant-tools';

const COMIDA = 'svc-comida';
const MESA_2 = 'res-mesa-2';
const MESA_6 = 'res-mesa-6';
const BARRA = 'res-barra';

const CATALOG: AssistantCatalog = {
  isRestaurant: true,
  services: [
    { ref: 'S1', id: COMIDA, name: 'Comida', durationMinutes: 90, price: 350 },
  ],
  resources: [
    {
      ref: 'R1',
      id: MESA_6,
      name: 'Mesa 6',
      kind: 'TABLE',
      capacity: 6,
      zone: 'Terraza',
      serviceIds: [COMIDA],
    },
    {
      ref: 'R2',
      id: MESA_2,
      name: 'Mesa 2',
      kind: 'TABLE',
      capacity: 4,
      zone: null,
      serviceIds: [COMIDA],
    },
    {
      ref: 'R3',
      id: BARRA,
      name: 'Barra',
      kind: 'TABLE',
      capacity: 2,
      zone: null,
      serviceIds: [COMIDA],
    },
  ],
};

/** Horas libres por mesa; una mesa sin entrada lanza una regla del negocio. */
function build(
  free: Record<string, string[]>,
  context: Partial<{ activeBookings: number; catalog: AssistantCatalog }> = {},
) {
  const execute = jest.fn(async (query: GetAvailabilityQuery) => {
    const times = free[query.resourceId];
    if (!times) {
      throw new BusinessRuleException(
        ErrorCode.RESOURCE_DOES_NOT_OFFER_SERVICE,
        'No.',
      );
    }
    return {
      date: query.date,
      resourceId: query.resourceId,
      serviceId: query.serviceId,
      durationMinutes: 90,
      slots: times.map((startTime) => ({
        startTime,
        endTime: `${String(Number(startTime.slice(0, 2)) + 1)}:30`,
      })),
    };
  });
  const tools = new BookingAssistantTools(
    { execute },
    {
      businessId: 'biz-2',
      catalog: context.catalog ?? CATALOG,
      today: '2026-11-09',
      daysAhead: 60,
      activeBookings: context.activeBookings ?? 0,
    },
  );
  return { tools, execute };
}

const propose = (change: Partial<ProposeInput> = {}): ProposeInput => ({
  message: 'Te dejo la reserva lista.',
  date: '2026-11-13',
  service: 'S1',
  party_size: 2,
  resource: '',
  start_time: '20:00',
  notes: '',
  ...change,
});

describe('BookingAssistantTools.check', () => {
  it('lista las horas libres de cada mesa donde cabe el grupo', async () => {
    const { tools, execute } = build({
      [MESA_6]: ['19:00', '20:00'],
      [MESA_2]: [],
    });

    const outcome = await tools.check({
      date: '2026-11-13',
      service: 'S1',
      party_size: 4,
      resource: '',
    });

    expect(outcome).toEqual({ ok: true, value: expect.any(String) });
    const text = (outcome as { value: string }).value;
    expect(text).toContain('vie 13 nov (2026-11-13)');
    expect(text).toContain('R1 Mesa 6 (hasta 6, Terraza): 19:00, 20:00');
    expect(text).toContain('R2 Mesa 2 (hasta 4): sin horas libres');
    // La barra es para 2: ni se consulta.
    expect(execute).toHaveBeenCalledTimes(2);
    expect(execute).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: 'biz-2', partySize: 4 }),
    );
  });

  it('rechaza fechas pasadas, claves inventadas y restaurantes sin personas', async () => {
    const { tools, execute } = build({});
    const base = { service: 'S1', party_size: 2, resource: '' };

    await expect(
      tools.check({ ...base, date: '2026-11-08' }),
    ).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('ya pasó'),
    });
    await expect(
      tools.check({ ...base, date: '2027-03-01' }),
    ).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('2027-01-08'),
    });
    await expect(
      tools.check({ ...base, date: '2026-11-13', service: 'S9' }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      tools.check({ ...base, date: '2026-11-13', resource: 'R9' }),
    ).resolves.toMatchObject({ ok: false });
    await expect(
      tools.check({ ...base, date: '2026-11-13', party_size: 0 }),
    ).resolves.toMatchObject({
      ok: false,
      error: expect.stringContaining('cuántas personas'),
    });
    expect(execute).not.toHaveBeenCalled();
  });
});

describe('BookingAssistantTools.propose', () => {
  it('sin preferencia elige la mesa más chica donde cabe el grupo', async () => {
    const { tools } = build({
      [MESA_6]: ['20:00'],
      [MESA_2]: ['20:00'],
      [BARRA]: ['20:00'],
    });

    const outcome = await tools.propose(propose({ notes: ' Cumpleaños ' }));

    expect(outcome).toEqual({
      ok: true,
      value: {
        resourceId: BARRA,
        resourceName: 'Barra',
        serviceId: COMIDA,
        serviceName: 'Comida',
        date: '2026-11-13',
        startTime: '20:00',
        endTime: '21:30',
        partySize: 2,
        notes: 'Cumpleaños',
        price: 350,
      },
    });
  });

  it('una hora ocupada devuelve las libres para ofrecerlas', async () => {
    const { tools } = build({ [MESA_6]: ['19:00'], [MESA_2]: ['21:00'] });

    const outcome = await tools.propose(propose({ party_size: 4 }));

    expect(outcome).toEqual({
      ok: false,
      error: expect.stringContaining('Horas libres: 19:00, 21:00'),
    });
  });

  it('respeta la mesa que eligió el cliente', async () => {
    const { tools } = build({ [MESA_6]: ['20:00'], [BARRA]: ['20:00'] });

    const outcome = await tools.propose(propose({ resource: 'R1' }));

    expect(outcome).toMatchObject({ ok: true, value: { resourceId: MESA_6 } });
  });

  it('con el tope de reservas activas no propone nada', async () => {
    const { tools, execute } = build(
      { [BARRA]: ['20:00'] },
      { activeBookings: 2 },
    );

    const outcome = await tools.propose(propose());

    expect(outcome).toMatchObject({
      ok: false,
      error: expect.stringContaining('2 reservas activas'),
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it('fuera de un restaurante no pide personas', async () => {
    const { tools } = build(
      { 'res-ana': ['10:00'] },
      {
        catalog: {
          isRestaurant: false,
          services: [
            {
              ref: 'S1',
              id: 'svc-corte',
              name: 'Corte',
              durationMinutes: 45,
              price: null,
            },
          ],
          resources: [
            {
              ref: 'R1',
              id: 'res-ana',
              name: 'Ana',
              kind: 'STAFF',
              capacity: null,
              zone: null,
              serviceIds: ['svc-corte'],
            },
          ],
        },
      },
    );

    const outcome = await tools.propose(
      propose({ party_size: 0, start_time: '10:00' }),
    );

    expect(outcome).toMatchObject({
      ok: true,
      value: { resourceName: 'Ana', partySize: null, price: null },
    });
  });
});
