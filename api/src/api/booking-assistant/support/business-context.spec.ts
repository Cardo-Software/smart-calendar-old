import { BOOKING } from '../../../testing/fixtures';
import type { PublicBusinessView } from '../../public-business/dto';
import { BOOKING_ASSISTANT_SYSTEM, OFF_TOPIC_REPLY } from './assistant-prompt';
import {
  buildCatalog,
  describeContext,
  describeWeek,
  type ScheduleSlice,
} from './business-context';

const VIEW: PublicBusinessView = {
  id: 'biz-2',
  slug: 'la-trattoria',
  name: 'La Trattoria',
  type: 'RESTAURANT',
  timezone: 'America/Mexico_City',
  address: 'Av. Reforma 10',
  phone: '5550001111',
  photo: null,
  headline: 'Pasta hecha en casa',
  description: null,
  googleReviewUrl: null,
  hasFloorPlan: true,
  assistantAvailable: true,
  resources: [
    {
      id: 'res-1',
      name: 'Mesa 1',
      kind: 'TABLE',
      description: null,
      photo: null,
      capacity: 4,
      zone: 'Terraza',
      serviceIds: ['svc-1'],
    },
    {
      id: 'res-2',
      name: 'Mesa 2',
      kind: 'TABLE',
      description: null,
      photo: null,
      capacity: 2,
      zone: null,
      serviceIds: ['svc-1'],
    },
  ],
  services: [
    {
      id: 'svc-1',
      name: 'Comida',
      durationMinutes: 90,
      price: 350,
      loyaltyVisits: null,
    },
  ],
};

/** 13:00–23:00 de lunes a viernes y 12:00–24:00 el sábado. */
const WEEK: ScheduleSlice[] = [
  ...[1, 2, 3, 4, 5].map((weekday) => ({
    resource_id: 'res-1',
    weekday,
    start_minute: 780,
    end_minute: 1380,
  })),
  { resource_id: 'res-1', weekday: 6, start_minute: 720, end_minute: 1440 },
];

describe('describeWeek', () => {
  it('junta los días seguidos con el mismo horario', () => {
    expect(describeWeek(WEEK)).toBe(
      'lun a vie 13:00–23:00 · sáb 12:00–24:00 · dom cerrado',
    );
  });

  it('dice los turnos partidos', () => {
    expect(
      describeWeek([
        { resource_id: 'r', weekday: 0, start_minute: 1140, end_minute: 1320 },
        { resource_id: 'r', weekday: 0, start_minute: 540, end_minute: 840 },
      ]),
    ).toBe('lun a sáb cerrado · dom 09:00–14:00 y 19:00–22:00');
  });
});

describe('describeContext', () => {
  const context = describeContext({
    business: VIEW,
    catalog: buildCatalog(VIEW),
    schedules: [
      ...WEEK,
      ...WEEK.map((slice) => ({ ...slice, resource_id: 'res-2' })),
    ],
    today: '2026-11-09',
    nowMinute: 18 * 60 + 40,
    clientName: 'María',
    bookings: [{ ...BOOKING, date: '2026-11-12', partySize: 4 }],
    proposed: [],
    remainingAfter: 1,
    daysAhead: 60,
  });

  it('da el negocio, el catálogo con claves cortas y el horario', () => {
    expect(context).toContain('Nombre: La Trattoria');
    expect(context).toContain('Giro: restaurante');
    expect(context).toContain('S1 · Comida · 90 min · $350 MXN');
    expect(context).toContain(
      'R1 · Mesa 1 · mesa · hasta 4 personas · zona: Terraza · servicios: S1',
    );
    // Mismo horario en las dos mesas: una sola línea.
    expect(context).toContain(
      'Todos: lun a vie 13:00–23:00 · sáb 12:00–24:00 · dom cerrado',
    );
    expect(context).not.toContain('res-1');
  });

  it('pone hoy, los próximos días y el límite para no calcular fechas', () => {
    expect(context).toContain(
      'Hoy es lunes 9 nov 2026 (2026-11-09), son las 18:40',
    );
    expect(context).toContain('vie 13 nov = 2026-11-13');
    expect(context).toContain('hasta el 2027-01-08');
  });

  it('sólo trae las reservas y el cupo del propio cliente', () => {
    expect(context).toContain('Nombre: María');
    expect(context).toContain('jue 12 nov (2026-11-12) 10:00–10:45');
    expect(context).toContain('Reservas activas: 1 de 2');
    expect(context).toContain('después de ésta: 1');
  });
});

describe('BOOKING_ASSISTANT_SYSTEM', () => {
  it('fija el alcance y la respuesta de fuera de tema', () => {
    expect(BOOKING_ASSISTANT_SYSTEM).toContain('# Alcance');
    expect(BOOKING_ASSISTANT_SYSTEM).toContain(OFF_TOPIC_REPLY);
    expect(BOOKING_ASSISTANT_SYSTEM).toContain('otros clientes');
    expect(BOOKING_ASSISTANT_SYSTEM).toContain('Nunca escribas código');
    expect(BOOKING_ASSISTANT_SYSTEM).toContain('NO crea la reserva');
  });
});
