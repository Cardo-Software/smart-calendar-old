import { BookingStatus } from '../../../domain/smart_calendar/entities';
import { toInstant } from '../../common/time';
import {
  buildAnalytics,
  granularityFor,
  previousPeriod,
  type AnalyticsBooking,
  type AnalyticsInput,
} from './build-analytics';

function booking(
  day: string,
  startMinute: number,
  status: BookingStatus,
  overrides: Partial<AnalyticsBooking> = {},
): AnalyticsBooking {
  return {
    status,
    resource_id: 'ana',
    service_id: 'corte',
    starts_at: toInstant(day, startMinute),
    ends_at: toInstant(day, startMinute + 30),
    ...overrides,
  };
}

function input(overrides: Partial<AnalyticsInput> = {}): AnalyticsInput {
  return {
    // Lunes 7 a domingo 13 de septiembre de 2026.
    from: '2026-09-07',
    to: '2026-09-13',
    withRevenue: true,
    bookings: [],
    resources: [
      { id: 'ana', name: 'Ana', zone_id: null, archived_at: null },
      { id: 'beto', name: 'Beto', zone_id: null, archived_at: null },
    ],
    zones: [],
    services: [
      { id: 'corte', name: 'Corte', price: 150 },
      { id: 'barba', name: 'Barba', price: 99.5 },
    ],
    // Ana trabaja lunes y martes de 9:00 a 13:00.
    schedule: [
      { resource_id: 'ana', weekday: 1, start_minute: 540, end_minute: 780 },
      { resource_id: 'ana', weekday: 2, start_minute: 540, end_minute: 780 },
    ],
    ...overrides,
  };
}

describe('previousPeriod', () => {
  it('es el tramo de la misma duración justo antes', () => {
    expect(previousPeriod('2026-09-07', '2026-09-13')).toEqual({
      from: '2026-08-31',
      to: '2026-09-06',
    });
  });
});

describe('granularityFor', () => {
  it.each([
    [7, 'DAY'],
    [31, 'DAY'],
    [90, 'WEEK'],
    [365, 'MONTH'],
  ])('%i días van por %s', (days, expected) => {
    expect(granularityFor(days)).toBe(expected);
  });
});

describe('buildAnalytics', () => {
  it('cuenta por estado el período y el anterior por separado', () => {
    const view = buildAnalytics(
      input({
        bookings: [
          booking('2026-09-07', 600, BookingStatus.COMPLETED),
          booking('2026-09-08', 600, BookingStatus.NO_SHOW),
          booking('2026-09-09', 600, BookingStatus.CANCELLED),
          booking('2026-09-13', 600, BookingStatus.CONFIRMED),
          booking('2026-09-01', 600, BookingStatus.COMPLETED),
        ],
      }),
    );

    expect(view.current.bookings).toEqual({
      total: 4,
      pending: 0,
      confirmed: 1,
      cancelled: 1,
      completed: 1,
      noShow: 1,
    });
    expect(view.previous).toMatchObject({
      from: '2026-08-31',
      to: '2026-09-06',
      bookings: { total: 1, completed: 1 },
    });
  });

  it('estima el dinero con el precio de cada servicio', () => {
    const view = buildAnalytics(
      input({
        bookings: [
          booking('2026-09-07', 600, BookingStatus.COMPLETED),
          booking('2026-09-07', 660, BookingStatus.COMPLETED, {
            service_id: 'barba',
          }),
          booking('2026-09-08', 600, BookingStatus.NO_SHOW),
          booking('2026-09-09', 600, BookingStatus.CANCELLED, {
            service_id: 'barba',
          }),
          booking('2026-09-10', 600, BookingStatus.PENDING),
        ],
      }),
    );

    expect(view.current.revenue).toEqual({
      earned: 249.5,
      expected: 150,
      lostToNoShows: 150,
      lostToCancellations: 99.5,
      averageTicket: 124.75,
    });
    expect(view.services).toEqual([
      {
        serviceId: 'corte',
        name: 'Corte',
        bookings: 3,
        completed: 1,
        revenue: 150,
      },
      {
        serviceId: 'barba',
        name: 'Barba',
        bookings: 1,
        completed: 1,
        revenue: 99.5,
      },
    ]);
  });

  it('sin dinero en restaurantes', () => {
    const view = buildAnalytics(
      input({
        withRevenue: false,
        bookings: [booking('2026-09-07', 600, BookingStatus.COMPLETED)],
      }),
    );

    expect(view.current.revenue).toBeNull();
    expect(view.resources[0].revenue).toBeNull();
    expect(view.services[0].revenue).toBeNull();
  });

  it('la ocupación suma el horario de cada día y no cuenta las canceladas', () => {
    const view = buildAnalytics(
      input({
        bookings: [
          booking('2026-09-07', 600, BookingStatus.COMPLETED),
          booking('2026-09-08', 600, BookingStatus.NO_SHOW),
          booking('2026-09-08', 660, BookingStatus.CANCELLED),
        ],
      }),
    );

    // Un lunes y un martes de 4 horas cada uno.
    expect(view.current.occupancy).toEqual({
      bookedMinutes: 60,
      scheduledMinutes: 480,
    });
    expect(view.resources.map((row) => [row.name, row.bookings])).toEqual([
      ['Ana', 2],
      ['Beto', 0],
    ]);
    expect(view.resources[0]).toMatchObject({
      noShow: 1,
      cancelled: 1,
      bookedMinutes: 60,
      scheduledMinutes: 480,
    });
  });

  it('un recurso archivado sólo aparece si tuvo reservas en el período', () => {
    const resources = [
      { id: 'ana', name: 'Ana', zone_id: null, archived_at: new Date() },
      { id: 'beto', name: 'Beto', zone_id: null, archived_at: new Date() },
    ];
    const view = buildAnalytics(
      input({
        resources,
        bookings: [booking('2026-09-07', 600, BookingStatus.COMPLETED)],
      }),
    );

    expect(view.resources.map((row) => row.name)).toEqual(['Ana']);
    // Ya no ofrece horario aunque le queden filas.
    expect(view.resources[0].scheduledMinutes).toBe(0);
  });

  it('agrupa las mesas por zona y deja las sueltas en "Sin zona"', () => {
    const view = buildAnalytics(
      input({
        withRevenue: false,
        zones: [
          { id: 'terraza', name: 'Terraza' },
          { id: 'salon', name: 'Salón' },
        ],
        resources: [
          { id: 'ana', name: 'Mesa 1', zone_id: 'terraza', archived_at: null },
          { id: 'beto', name: 'Mesa 2', zone_id: null, archived_at: null },
        ],
        bookings: [
          booking('2026-09-07', 600, BookingStatus.COMPLETED),
          booking('2026-09-07', 600, BookingStatus.COMPLETED, {
            resource_id: 'beto',
          }),
        ],
      }),
    );

    expect(view.zones).toEqual([
      {
        zoneId: 'salon',
        name: 'Salón',
        bookings: 0,
        bookedMinutes: 0,
        scheduledMinutes: 0,
      },
      {
        zoneId: 'terraza',
        name: 'Terraza',
        bookings: 1,
        bookedMinutes: 30,
        scheduledMinutes: 480,
      },
      {
        zoneId: null,
        name: 'Sin zona',
        bookings: 1,
        bookedMinutes: 30,
        scheduledMinutes: 0,
      },
    ]);
  });

  it('sin zonas no devuelve el desglose', () => {
    expect(buildAnalytics(input()).zones).toEqual([]);
  });

  it('la serie diaria tiene un punto por día, también los vacíos', () => {
    const view = buildAnalytics(
      input({
        bookings: [
          booking('2026-09-07', 600, BookingStatus.COMPLETED),
          booking('2026-09-07', 660, BookingStatus.CANCELLED),
          booking('2026-09-09', 600, BookingStatus.PENDING),
        ],
      }),
    );

    expect(view.granularity).toBe('DAY');
    expect(view.series).toHaveLength(7);
    expect(view.series[0]).toEqual({
      start: '2026-09-07',
      upcoming: 0,
      completed: 1,
      noShow: 0,
      cancelled: 1,
    });
    expect(view.series[2].upcoming).toBe(1);
  });

  it('la serie semanal corta en lunes', () => {
    // Del jueves 3 de septiembre al 31 de octubre: 59 días.
    const view = buildAnalytics(
      input({
        from: '2026-09-03',
        to: '2026-10-31',
        bookings: [booking('2026-09-08', 600, BookingStatus.COMPLETED)],
      }),
    );

    expect(view.granularity).toBe('WEEK');
    expect(view.series.slice(0, 3).map((point) => point.start)).toEqual([
      '2026-09-03',
      '2026-09-07',
      '2026-09-14',
    ]);
    expect(view.series[1].completed).toBe(1);
  });

  it('el mapa de calor cuenta por día de la semana y hora', () => {
    const view = buildAnalytics(
      input({
        bookings: [
          booking('2026-09-07', 610, BookingStatus.COMPLETED),
          booking('2026-09-14', 600, BookingStatus.CONFIRMED, {
            starts_at: toInstant('2026-09-07', 630),
          }),
          booking('2026-09-07', 600, BookingStatus.CANCELLED),
        ],
      }),
    );

    // Lunes (1) a las 10:00: dos, sin contar la cancelada.
    expect(view.heatmap[1][10]).toBe(2);
    expect(view.heatmap.flat().reduce((sum, count) => sum + count, 0)).toBe(2);
  });
});
