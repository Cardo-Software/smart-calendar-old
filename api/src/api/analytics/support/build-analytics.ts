import {
  ACTIVE_BOOKING_STATUSES,
  BookingStatus,
} from '../../../domain/smart_calendar/entities';
import { addDays, toCalendarDay, weekdayOf } from '../../common/time';
import type {
  AnalyticsGranularity,
  AnalyticsPeriod,
  AnalyticsView,
  BookingTotals,
  ResourceStats,
  SeriesPoint,
  ServiceStats,
  ZoneStats,
} from '../dto';

/** Hasta un mes la serie va por día; hasta unos cuatro meses, por semana. */
const DAILY_UP_TO_DAYS = 31;
const WEEKLY_UP_TO_DAYS = 120;

const NO_ZONE_NAME = 'Sin zona';

export interface AnalyticsBooking {
  status: BookingStatus;
  resource_id: string;
  service_id: string;
  starts_at: Date;
  ends_at: Date;
  /** La visita gratis de la tarjeta de sellos: no suma ingresos. */
  loyalty_reward?: boolean;
}

export interface AnalyticsResource {
  id: string;
  name: string;
  zone_id: string | null;
  archived_at: Date | null;
}

export interface AnalyticsService {
  id: string;
  name: string;
  price: number | null;
}

export interface AnalyticsScheduleEntry {
  resource_id: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
}

export interface AnalyticsInput {
  from: string;
  to: string;
  /** Sin dinero: los restaurantes no cobran por servicio. */
  withRevenue: boolean;
  /** Las del período y las del anterior, de la misma duración. */
  bookings: readonly AnalyticsBooking[];
  /** Incluye los archivados: sus reservas pasadas siguen contando. */
  resources: readonly AnalyticsResource[];
  zones: readonly { id: string; name: string }[];
  /** Incluye los archivados, por la misma razón. */
  services: readonly AnalyticsService[];
  schedule: readonly AnalyticsScheduleEntry[];
}

/** Días del período, inclusivo. */
export function daysBetween(from: string, to: string): number {
  return (
    Math.round(
      (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
        86_400_000,
    ) + 1
  );
}

/** El período de la misma duración que termina justo antes de `from`. */
export function previousPeriod(
  from: string,
  to: string,
): { from: string; to: string } {
  const length = daysBetween(from, to);

  return { from: addDays(from, -length), to: addDays(from, -1) };
}

export function granularityFor(days: number): AnalyticsGranularity {
  if (days <= DAILY_UP_TO_DAYS) return 'DAY';
  if (days <= WEEKLY_UP_TO_DAYS) return 'WEEK';
  return 'MONTH';
}

/**
 * Las cifras del panel de analítica. Todo se calcula en memoria sobre las
 * reservas de los dos períodos: un negocio no junta tantas en un año como
 * para que valga la pena repartirlo en consultas agregadas.
 *
 * Las fechas siguen el convenio del proyecto (hora local codificada como
 * UTC), así que el día y la hora de una reserva se leen con getUTC*.
 */
export function buildAnalytics(input: AnalyticsInput): AnalyticsView {
  const previous = previousPeriod(input.from, input.to);
  const inCurrent = input.bookings.filter((booking) =>
    isWithin(booking, input.from, input.to),
  );
  const inPrevious = input.bookings.filter((booking) =>
    isWithin(booking, previous.from, previous.to),
  );

  const prices = new Map(
    input.services.map((service) => [service.id, service.price ?? 0]),
  );
  const priceOf = (booking: AnalyticsBooking) =>
    booking.loyalty_reward ? 0 : (prices.get(booking.service_id) ?? 0);

  const minutesByResource = scheduledMinutesByResource(
    input.schedule,
    input.from,
    input.to,
  );
  const previousMinutesByResource = scheduledMinutesByResource(
    input.schedule,
    previous.from,
    previous.to,
  );
  // Un archivado no tiene horario que ofrecer, aunque le queden filas.
  const scheduledFor = (
    minutes: Map<string, number>,
    resource: AnalyticsResource,
  ) => (resource.archived_at ? 0 : (minutes.get(resource.id) ?? 0));

  const resources = input.resources
    .map((resource) =>
      resourceStats(
        resource,
        inCurrent.filter((booking) => booking.resource_id === resource.id),
        scheduledFor(minutesByResource, resource),
        input.withRevenue ? priceOf : null,
      ),
    )
    // Un archivado sin reservas en el período no aporta nada.
    .filter(
      (stats, index) =>
        !input.resources[index].archived_at ||
        stats.bookings + stats.cancelled > 0,
    )
    .sort((a, b) => b.bookings - a.bookings || a.name.localeCompare(b.name));

  const period = (
    range: { from: string; to: string },
    bookings: readonly AnalyticsBooking[],
    minutes: Map<string, number>,
  ): AnalyticsPeriod => ({
    from: range.from,
    to: range.to,
    bookings: totalsOf(bookings),
    revenue: input.withRevenue ? revenueOf(bookings, priceOf) : null,
    occupancy: {
      bookedMinutes: bookedMinutesOf(bookings),
      scheduledMinutes: input.resources.reduce(
        (sum, resource) => sum + scheduledFor(minutes, resource),
        0,
      ),
    },
  });

  const granularity = granularityFor(daysBetween(input.from, input.to));

  return {
    current: period(input, inCurrent, minutesByResource),
    previous: period(previous, inPrevious, previousMinutesByResource),
    granularity,
    series: seriesOf(inCurrent, input.from, input.to, granularity),
    heatmap: heatmapOf(inCurrent),
    resources,
    zones: zonesOf(input.zones, input.resources, resources),
    services: servicesOf(
      input.services,
      inCurrent,
      input.withRevenue ? priceOf : null,
    ),
  };
}

function isWithin(booking: AnalyticsBooking, from: string, to: string) {
  const day = toCalendarDay(booking.starts_at);
  return day >= from && day <= to;
}

function isLive(booking: AnalyticsBooking): boolean {
  return booking.status !== BookingStatus.CANCELLED;
}

function totalsOf(bookings: readonly AnalyticsBooking[]): BookingTotals {
  const count = (status: BookingStatus) =>
    bookings.filter((booking) => booking.status === status).length;

  return {
    total: bookings.length,
    pending: count(BookingStatus.PENDING),
    confirmed: count(BookingStatus.CONFIRMED),
    cancelled: count(BookingStatus.CANCELLED),
    completed: count(BookingStatus.COMPLETED),
    noShow: count(BookingStatus.NO_SHOW),
  };
}

function revenueOf(
  bookings: readonly AnalyticsBooking[],
  priceOf: (booking: AnalyticsBooking) => number,
) {
  const sumOf = (matches: (booking: AnalyticsBooking) => boolean) =>
    roundMoney(
      bookings
        .filter(matches)
        .reduce((sum, booking) => sum + priceOf(booking), 0),
    );
  const completed = bookings.filter(
    (booking) => booking.status === BookingStatus.COMPLETED,
  ).length;
  const earned = sumOf((booking) => booking.status === BookingStatus.COMPLETED);

  return {
    earned,
    expected: sumOf((booking) =>
      ACTIVE_BOOKING_STATUSES.includes(booking.status),
    ),
    lostToNoShows: sumOf((booking) => booking.status === BookingStatus.NO_SHOW),
    lostToCancellations: sumOf(
      (booking) => booking.status === BookingStatus.CANCELLED,
    ),
    averageTicket: completed === 0 ? null : roundMoney(earned / completed),
  };
}

/** El tiempo que ocupan las reservas no canceladas, también los no-shows. */
function bookedMinutesOf(bookings: readonly AnalyticsBooking[]): number {
  return bookings
    .filter(isLive)
    .reduce(
      (sum, booking) =>
        sum +
        (booking.ends_at.getTime() - booking.starts_at.getTime()) / 60_000,
      0,
    );
}

/** Minutos de horario de cada recurso sumando cada día del período. */
function scheduledMinutesByResource(
  schedule: readonly AnalyticsScheduleEntry[],
  from: string,
  to: string,
): Map<string, number> {
  const weekdays = new Array<number>(7).fill(0);

  for (let day = from; day <= to; day = addDays(day, 1)) {
    weekdays[weekdayOf(day)]++;
  }

  const minutes = new Map<string, number>();

  for (const entry of schedule) {
    minutes.set(
      entry.resource_id,
      (minutes.get(entry.resource_id) ?? 0) +
        (entry.end_minute - entry.start_minute) * weekdays[entry.weekday],
    );
  }

  return minutes;
}

function resourceStats(
  resource: AnalyticsResource,
  bookings: readonly AnalyticsBooking[],
  scheduledMinutes: number,
  priceOf: ((booking: AnalyticsBooking) => number) | null,
): ResourceStats {
  const totals = totalsOf(bookings);

  return {
    resourceId: resource.id,
    name: resource.name,
    bookings: totals.total - totals.cancelled,
    completed: totals.completed,
    noShow: totals.noShow,
    cancelled: totals.cancelled,
    revenue: priceOf ? revenueOf(bookings, priceOf).earned : null,
    bookedMinutes: bookedMinutesOf(bookings),
    scheduledMinutes,
  };
}

/** Las zonas con lo que suman sus mesas; las mesas sin zona, al final. */
function zonesOf(
  zones: readonly { id: string; name: string }[],
  resources: readonly AnalyticsResource[],
  stats: readonly ResourceStats[],
): ZoneStats[] {
  if (zones.length === 0) {
    return [];
  }

  const zoneOf = new Map(
    resources.map((resource) => [resource.id, resource.zone_id]),
  );
  const sumFor = (zoneId: string | null, name: string): ZoneStats => {
    const members = stats.filter(
      (row) => (zoneOf.get(row.resourceId) ?? null) === zoneId,
    );

    return {
      zoneId,
      name,
      bookings: members.reduce((sum, row) => sum + row.bookings, 0),
      bookedMinutes: members.reduce((sum, row) => sum + row.bookedMinutes, 0),
      scheduledMinutes: members.reduce(
        (sum, row) => sum + row.scheduledMinutes,
        0,
      ),
    };
  };

  const rows = [...zones]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((zone) => sumFor(zone.id, zone.name));
  const unzoned = sumFor(null, NO_ZONE_NAME);

  return unzoned.bookings > 0 || unzoned.scheduledMinutes > 0
    ? [...rows, unzoned]
    : rows;
}

function servicesOf(
  services: readonly AnalyticsService[],
  bookings: readonly AnalyticsBooking[],
  priceOf: ((booking: AnalyticsBooking) => number) | null,
): ServiceStats[] {
  return services
    .map((service) => {
      const own = bookings.filter(
        (booking) => booking.service_id === service.id,
      );
      const totals = totalsOf(own);

      return {
        serviceId: service.id,
        name: service.name,
        bookings: totals.total - totals.cancelled,
        completed: totals.completed,
        revenue: priceOf ? revenueOf(own, priceOf).earned : null,
      };
    })
    .filter((row) => row.bookings > 0)
    .sort((a, b) => b.bookings - a.bookings || a.name.localeCompare(b.name));
}

/** Un punto por tramo, también los vacíos: la gráfica no salta días. */
function seriesOf(
  bookings: readonly AnalyticsBooking[],
  from: string,
  to: string,
  granularity: AnalyticsGranularity,
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const pointOfDay = new Map<string, SeriesPoint>();

  for (let day = from; day <= to; day = addDays(day, 1)) {
    const opensBucket =
      day === from ||
      granularity === 'DAY' ||
      (granularity === 'WEEK' && weekdayOf(day) === 1) ||
      (granularity === 'MONTH' && day.endsWith('-01'));

    if (opensBucket) {
      points.push({
        start: day,
        upcoming: 0,
        completed: 0,
        noShow: 0,
        cancelled: 0,
      });
    }

    pointOfDay.set(day, points[points.length - 1]);
  }

  for (const booking of bookings) {
    const point = pointOfDay.get(toCalendarDay(booking.starts_at));

    if (!point) continue;

    if (booking.status === BookingStatus.COMPLETED) point.completed++;
    else if (booking.status === BookingStatus.NO_SHOW) point.noShow++;
    else if (booking.status === BookingStatus.CANCELLED) point.cancelled++;
    else point.upcoming++;
  }

  return points;
}

function heatmapOf(bookings: readonly AnalyticsBooking[]): number[][] {
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));

  for (const booking of bookings.filter(isLive)) {
    grid[booking.starts_at.getUTCDay()][booking.starts_at.getUTCHours()]++;
  }

  return grid;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
