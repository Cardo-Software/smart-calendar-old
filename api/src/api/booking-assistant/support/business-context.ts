import {
  ACTIVE_BOOKING_STATUSES,
  BusinessType,
  type BookingStatus,
  type ResourceKind,
} from '../../../domain/smart_calendar/entities';
import type { BookingView } from '../../bookings/dto';
import { MAX_ACTIVE_BOOKINGS_PER_CLIENT } from '../../bookings/support/client-booking-policy';
import { addDays, weekdayOf } from '../../common/time';
import type { PublicBusinessView } from '../../public-business/dto';
import type { BookingProposalView } from '../dto';

/**
 * Lo que el asistente sabe del negocio. Recursos y servicios van con una
 * clave corta (R1, S1) en vez del UUID: el modelo no se equivoca copiándola
 * y la API la traduce de vuelta, así que sólo puede tocar lo de este negocio.
 */
export interface AssistantCatalog {
  isRestaurant: boolean;
  resources: CatalogResource[];
  services: CatalogService[];
}

export interface CatalogResource {
  ref: string;
  id: string;
  name: string;
  kind: ResourceKind;
  capacity: number | null;
  zone: string | null;
  serviceIds: string[];
}

export interface CatalogService {
  ref: string;
  id: string;
  name: string;
  durationMinutes: number;
  price: number | null;
}

/** Un tramo del horario semanal (como `resource_schedule`). */
export interface ScheduleSlice {
  resource_id: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
}

export function buildCatalog(business: PublicBusinessView): AssistantCatalog {
  return {
    isRestaurant: business.type === BusinessType.RESTAURANT,
    resources: business.resources.map((resource, index) => ({
      ref: `R${index + 1}`,
      id: resource.id,
      name: resource.name,
      kind: resource.kind,
      capacity: resource.capacity,
      zone: resource.zone,
      serviceIds: resource.serviceIds,
    })),
    services: business.services.map((service, index) => ({
      ref: `S${index + 1}`,
      id: service.id,
      name: service.name,
      durationMinutes: service.durationMinutes,
      price: service.price,
    })),
  };
}

const WEEKDAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const WEEKDAYS_LONG = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];
const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];
/** La semana como la dice la gente: de lunes a domingo. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const BUSINESS_TYPES: Record<BusinessType, string> = {
  BARBERSHOP: 'barbería',
  SALON: 'salón de belleza',
  SPA: 'spa',
  CLINIC: 'consultorio',
  RESTAURANT: 'restaurante',
  OTHER: 'negocio',
};

const RESOURCE_KINDS: Record<ResourceKind, string> = {
  STAFF: 'profesional',
  TABLE: 'mesa',
  ROOM: 'sala',
};

const STATUSES: Record<BookingStatus, string> = {
  PENDING: 'pendiente de confirmar',
  CONFIRMED: 'confirmada',
  CANCELLED: 'cancelada',
  COMPLETED: 'completada',
  NO_SHOW: 'no asistió',
};

/** Minutos desde medianoche como HH:MM; 1440 = 24:00 (cierre a medianoche). */
export function hhmm(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "mar 10 nov" de un YYYY-MM-DD. */
export function shortDay(day: string): string {
  const [, month, date] = day.split('-').map(Number);
  return `${WEEKDAYS[weekdayOf(day)]} ${date} ${MONTHS[month - 1]}`;
}

function price(value: number | null): string {
  return value === null ? 'precio no publicado' : `$${value} MXN`;
}

/** "lun a vie 13:00–23:00 · sáb 12:00–17:00 y 19:00–01:00 · dom cerrado". */
export function describeWeek(slices: readonly ScheduleSlice[]): string {
  const byDay = WEEK_ORDER.map((weekday) => {
    const ranges = slices
      .filter((slice) => slice.weekday === weekday)
      .sort((a, b) => a.start_minute - b.start_minute)
      .map((slice) => `${hhmm(slice.start_minute)}–${hhmm(slice.end_minute)}`);
    return { weekday, text: ranges.length ? ranges.join(' y ') : 'cerrado' };
  });

  const groups: { from: number; to: number; text: string }[] = [];
  for (const day of byDay) {
    const last = groups[groups.length - 1];
    if (last && last.text === day.text) last.to = day.weekday;
    else groups.push({ from: day.weekday, to: day.weekday, text: day.text });
  }

  return groups
    .map(({ from, to, text }) => {
      const days =
        from === to ? WEEKDAYS[from] : `${WEEKDAYS[from]} a ${WEEKDAYS[to]}`;
      return `${days} ${text}`;
    })
    .join(' · ');
}

export interface ContextInput {
  business: PublicBusinessView;
  catalog: AssistantCatalog;
  schedules: readonly ScheduleSlice[];
  /** Hoy (YYYY-MM-DD) y la hora (minutos) en la zona del negocio. */
  today: string;
  nowMinute: number;
  clientName: string;
  /** Sus reservas próximas. */
  bookings: readonly BookingView[];
  /** Reservas que ya le propuso este mes (pudo confirmarlas o no). */
  proposed: readonly BookingProposalView[];
  /** Preguntas que le quedan este mes después de la que está haciendo. */
  remainingAfter: number;
  daysAhead: number;
}

/**
 * El bloque de datos que acompaña a la pregunta. Todo lo que el asistente
 * puede contar sale de aquí o de sus herramientas; lo que no está, no lo sabe.
 */
export function describeContext(input: ContextInput): string {
  const { business, catalog } = input;
  const lines: string[] = [];
  const push = (label: string, value: string | null | undefined) => {
    if (value?.trim()) lines.push(`${label}: ${value.trim()}`);
  };

  lines.push('<negocio>');
  push('Nombre', business.name);
  push('Giro', BUSINESS_TYPES[business.type]);
  push('Lema', business.headline);
  push('Descripción', business.description);
  push('Dirección', business.address);
  push('Teléfono', business.phone);
  push('Reseñas en Google', business.googleReviewUrl);
  lines.push('</negocio>');

  lines.push('<servicios>');
  if (!catalog.services.length) lines.push('(no hay servicios publicados)');
  for (const service of catalog.services) {
    lines.push(
      `${service.ref} · ${service.name} · ${service.durationMinutes} min · ${price(service.price)}`,
    );
  }
  lines.push('</servicios>');

  const serviceRef = new Map(catalog.services.map((s) => [s.id, s.ref]));
  lines.push(catalog.isRestaurant ? '<mesas>' : '<recursos>');
  if (!catalog.resources.length) lines.push('(no hay nada publicado)');
  for (const resource of catalog.resources) {
    const parts = [
      resource.ref,
      resource.name,
      RESOURCE_KINDS[resource.kind],
      resource.capacity ? `hasta ${resource.capacity} personas` : null,
      resource.zone ? `zona: ${resource.zone}` : null,
      `servicios: ${
        resource.serviceIds
          .map((id) => serviceRef.get(id))
          .filter(Boolean)
          .join(', ') || 'ninguno'
      }`,
    ];
    lines.push(parts.filter(Boolean).join(' · '));
  }
  lines.push(catalog.isRestaurant ? '</mesas>' : '</recursos>');

  // Un horario por grupo de recursos que comparten el mismo.
  const byText = new Map<string, string[]>();
  for (const resource of catalog.resources) {
    const text = describeWeek(
      input.schedules.filter((slice) => slice.resource_id === resource.id),
    );
    byText.set(text, [...(byText.get(text) ?? []), resource.ref]);
  }
  lines.push('<horario>');
  if (!byText.size) lines.push('(sin horario publicado)');
  for (const [text, refs] of byText) {
    lines.push(
      byText.size === 1 ? `Todos: ${text}` : `${refs.join(', ')}: ${text}`,
    );
  }
  lines.push('</horario>');

  const [year, month, date] = input.today.split('-').map(Number);
  const upcoming = Array.from({ length: 14 }, (_, index) => {
    const day = addDays(input.today, index + 1);
    return `${shortDay(day)} = ${day}`;
  });
  lines.push('<calendario>');
  lines.push(
    `Hoy es ${WEEKDAYS_LONG[weekdayOf(input.today)]} ${date} ${MONTHS[month - 1]} ${year} (${input.today}), son las ${hhmm(input.nowMinute)} en el negocio.`,
  );
  lines.push(`Próximos días: ${upcoming.join('; ')}.`);
  lines.push(
    `Se puede consultar y reservar hasta el ${addDays(input.today, input.daysAhead)}.`,
  );
  lines.push('</calendario>');

  const active = input.bookings.filter((booking) =>
    ACTIVE_BOOKING_STATUSES.includes(booking.status),
  );
  lines.push('<cliente>');
  push('Nombre', input.clientName);
  if (!input.bookings.length) lines.push('Reservas próximas: ninguna.');
  else {
    lines.push('Reservas próximas:');
    for (const booking of input.bookings) {
      const party = booking.partySize ? ` · ${booking.partySize} personas` : '';
      lines.push(
        `- ${shortDay(booking.date)} (${booking.date}) ${booking.startTime}–${booking.endTime} · ${booking.service.name} · ${booking.resource.name}${party} · ${STATUSES[booking.status]}`,
      );
    }
  }
  lines.push(
    `Reservas activas: ${active.length} de ${MAX_ACTIVE_BOOKINGS_PER_CLIENT} permitidas a la vez.`,
  );
  for (const proposal of input.proposed) {
    lines.push(
      `Este mes ya le propusiste: ${shortDay(proposal.date)} (${proposal.date}) ${proposal.startTime} · ${proposal.serviceName} · ${proposal.resourceName}. Si la confirmó, aparece en sus reservas próximas.`,
    );
  }
  lines.push(
    `Preguntas que le quedan este mes después de ésta: ${input.remainingAfter}.`,
  );
  lines.push('</cliente>');

  return lines.join('\n');
}
