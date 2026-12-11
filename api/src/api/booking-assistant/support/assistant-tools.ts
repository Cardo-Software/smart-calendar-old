import type { BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages';

import type {
  AvailabilitySlotView,
  GetAvailabilityApi,
} from '../../availability';
import { MAX_ACTIVE_BOOKINGS_PER_CLIENT } from '../../bookings/support/client-booking-policy';
import { ServerException } from '../../common/exceptions';
import { addDays, DAY_TIME_PATTERN, isCalendarDay } from '../../common/time';
import type { BookingProposalView } from '../dto';
import type {
  AssistantCatalog,
  CatalogResource,
  CatalogService,
} from './business-context';
import { shortDay } from './business-context';

export const CHECK_TOOL_NAME = 'check_availability';
export const PROPOSE_TOOL_NAME = 'propose_booking';

/** Lo más que se le enseña al modelo de horas libres de un recurso. */
const MAX_TIMES_SHOWN = 40;

const string = (description: string) => ({ type: 'string', description });
const integer = (description: string) => ({ type: 'integer', description });

const QUERY_PROPERTIES = {
  date: string('Día en formato YYYY-MM-DD, tomado de <calendario>.'),
  service: string('Clave del servicio (S1, S2...) de <servicios>.'),
  party_size: integer(
    'Cuántas personas. Obligatorio en restaurantes; 0 en otros negocios.',
  ),
  resource: string(
    'Clave de la mesa o el recurso (R1, R2...) si el cliente lo eligió; cadena vacía si no tiene preferencia.',
  ),
};

/** Consultar horas libres: no cambia nada, se puede llamar cuanto haga falta. */
export const CHECK_AVAILABILITY_TOOL: BetaTool = {
  name: CHECK_TOOL_NAME,
  description:
    'Devuelve las horas de inicio libres de un día para un servicio, por ' +
    'mesa o recurso. Úsala antes de decir que hay lugar y antes de proponer ' +
    'una reserva. Sólo lee la agenda.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: ['date', 'service', 'party_size', 'resource'],
    properties: QUERY_PROPERTIES,
  },
};

/** Dejar lista una reserva para que el cliente la confirme. */
export const PROPOSE_BOOKING_TOOL: BetaTool = {
  name: PROPOSE_TOOL_NAME,
  description:
    'Le muestra al cliente una reserva lista con un botón para confirmarla. ' +
    'NO la crea: sólo queda hecha si el cliente pulsa el botón. Úsala cuando ' +
    'tengas servicio, fecha, hora y (en restaurantes) personas, y la hora ' +
    'haya salido libre en check_availability. Termina tu respuesta.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'message',
      'date',
      'service',
      'party_size',
      'resource',
      'start_time',
      'notes',
    ],
    properties: {
      message: string(
        'Lo que le dices al cliente junto con la reserva, breve y en español: qué le dejaste listo y que la confirme con el botón.',
      ),
      ...QUERY_PROPERTIES,
      start_time: string('Hora de inicio HH:MM (24 h), una de las libres.'),
      notes: string(
        'Algo que el cliente pidió anotar para el negocio (cumpleaños, silla para bebé...); cadena vacía si nada.',
      ),
    },
  },
};

export const BOOKING_ASSISTANT_TOOLS = [
  CHECK_AVAILABILITY_TOOL,
  PROPOSE_BOOKING_TOOL,
];

export interface CheckInput {
  date: string;
  service: string;
  party_size: number;
  resource: string;
}

export interface ProposeInput extends CheckInput {
  message: string;
  start_time: string;
  notes: string;
}

export interface ToolsContext {
  businessId: string;
  catalog: AssistantCatalog;
  /** Hoy (YYYY-MM-DD) en la zona del negocio. */
  today: string;
  daysAhead: number;
  /** Reservas pendientes o confirmadas que el cliente tiene por delante. */
  activeBookings: number;
}

type Outcome<T> = { ok: true; value: T } | { ok: false; error: string };

interface Query {
  date: string;
  service: CatalogService;
  partySize: number | null;
  candidates: CatalogResource[];
  /** El cliente eligió mesa o recurso. */
  pinned: boolean;
}

interface Free {
  resource: CatalogResource;
  slots: AvailabilitySlotView[];
}

/**
 * Lo que hacen las herramientas del asistente. Todo pasa por el cálculo de
 * disponibilidad de siempre y queda dentro del negocio del cliente: el
 * modelo sólo nombra claves del catálogo, nunca ids.
 */
export class BookingAssistantTools {
  constructor(
    private readonly availability: GetAvailabilityApi,
    private readonly context: ToolsContext,
  ) {}

  /** El texto que recibe el modelo como resultado de `check_availability`. */
  async check(input: CheckInput): Promise<Outcome<string>> {
    const query = this.resolveQuery(input);
    if (!query.ok) return query;

    const { date, service, partySize } = query.value;
    const free = await this.freeTimes(query.value);
    const party = partySize ? `, ${partySize} personas` : '';
    const lines = [
      `Horas libres del ${shortDay(date)} (${date}) para ${service.ref} ${service.name} (${service.durationMinutes} min)${party}:`,
      ...free.map(({ resource, slots }) => {
        const label = describeResource(resource);
        if (!slots.length) return `${label}: sin horas libres`;
        const times = slots.slice(0, MAX_TIMES_SHOWN).map((s) => s.startTime);
        const more =
          slots.length > MAX_TIMES_SHOWN
            ? ` (y ${slots.length - MAX_TIMES_SHOWN} más)`
            : '';
        return `${label}: ${times.join(', ')}${more}`;
      }),
    ];
    if (free.every(({ slots }) => !slots.length)) {
      lines.push('Ese día no hay lugar. Prueba otro día.');
    }

    return { ok: true, value: lines.join('\n') };
  }

  /** La reserva que verá el cliente, o por qué no se puede proponer. */
  async propose(input: ProposeInput): Promise<Outcome<BookingProposalView>> {
    if (this.context.activeBookings >= MAX_ACTIVE_BOOKINGS_PER_CLIENT) {
      return {
        ok: false,
        error: `El cliente ya tiene ${MAX_ACTIVE_BOOKINGS_PER_CLIENT} reservas activas y no puede hacer otra hasta que pase o cancele una. Explícaselo; no propongas la reserva.`,
      };
    }
    if (!DAY_TIME_PATTERN.test(input.start_time)) {
      return {
        ok: false,
        error: `La hora "${input.start_time}" no es válida: usa HH:MM en 24 h.`,
      };
    }

    const query = this.resolveQuery(input);
    if (!query.ok) return query;

    const free = await this.freeTimes(query.value);
    const options = free.flatMap(({ resource, slots }) => {
      const slot = slots.find((s) => s.startTime === input.start_time);
      return slot ? [{ resource, slot }] : [];
    });

    if (!options.length) {
      const times = [
        ...new Set(free.flatMap(({ slots }) => slots.map((s) => s.startTime))),
      ].sort();
      const where = query.value.pinned
        ? ` en ${describeResource(query.value.candidates[0])}`
        : '';
      return {
        ok: false,
        error: times.length
          ? `A las ${input.start_time}${where} no hay lugar ese día. Horas libres: ${times.slice(0, MAX_TIMES_SHOWN).join(', ')}. Ofrécele las más cercanas al cliente; no propongas una hora ocupada.`
          : `Ese día no hay lugar${where}. Ofrécele otro día.`,
      };
    }

    // En un restaurante, la mesa más chica donde cabe el grupo: las grandes
    // quedan para los grupos grandes.
    const [chosen] = this.context.catalog.isRestaurant
      ? [...options].sort(
          (a, b) =>
            (a.resource.capacity ?? Infinity) -
            (b.resource.capacity ?? Infinity),
        )
      : options;
    const { service, date, partySize } = query.value;
    const notes = input.notes.trim().slice(0, 500);

    return {
      ok: true,
      value: {
        resourceId: chosen.resource.id,
        resourceName: chosen.resource.name,
        serviceId: service.id,
        serviceName: service.name,
        date,
        startTime: chosen.slot.startTime,
        endTime: chosen.slot.endTime,
        partySize,
        notes: notes || null,
        price: service.price,
      },
    };
  }

  private resolveQuery(input: CheckInput): Outcome<Query> {
    const { catalog, today, daysAhead } = this.context;
    const last = addDays(today, daysAhead);

    if (!isCalendarDay(input.date)) {
      return {
        ok: false,
        error: `La fecha "${String(input.date)}" no es válida.`,
      };
    }
    if (input.date < today) {
      return {
        ok: false,
        error: `El ${input.date} ya pasó; hoy es ${today}.`,
      };
    }
    if (input.date > last) {
      return {
        ok: false,
        error: `Sólo se puede consultar hasta el ${last}.`,
      };
    }

    const service = catalog.services.find((s) => s.ref === input.service);
    if (!service) {
      return {
        ok: false,
        error: `No hay un servicio "${input.service}". Usa una clave de <servicios>.`,
      };
    }

    const partySize = catalog.isRestaurant ? input.party_size : null;
    if (partySize !== null && (partySize < 1 || partySize > 500)) {
      return {
        ok: false,
        error:
          'En un restaurante hace falta saber cuántas personas son: pregúntaselo al cliente.',
      };
    }

    const fits = (resource: CatalogResource) =>
      partySize === null ||
      resource.capacity === null ||
      resource.capacity >= partySize;
    const offers = (resource: CatalogResource) =>
      resource.serviceIds.includes(service.id);

    const ref = input.resource.trim();
    if (ref) {
      const resource = catalog.resources.find((r) => r.ref === ref);
      if (!resource) {
        return {
          ok: false,
          error: `No hay "${ref}" en el negocio. Usa una clave de la lista o cadena vacía.`,
        };
      }
      if (!offers(resource)) {
        return {
          ok: false,
          error: `${describeResource(resource)} no ofrece ${service.ref} ${service.name}.`,
        };
      }
      if (!fits(resource)) {
        return {
          ok: false,
          error: `En ${describeResource(resource)} no caben ${partySize} personas.`,
        };
      }
      return {
        ok: true,
        value: {
          date: input.date,
          service,
          partySize,
          candidates: [resource],
          pinned: true,
        },
      };
    }

    const candidates = catalog.resources.filter(
      (resource) => offers(resource) && fits(resource),
    );
    if (!candidates.length) {
      return {
        ok: false,
        error: partySize
          ? `Ninguna mesa con ${service.ref} ${service.name} es para ${partySize} personas.`
          : `Nadie ofrece ${service.ref} ${service.name} por ahora.`,
      };
    }

    return {
      ok: true,
      value: {
        date: input.date,
        service,
        partySize,
        candidates,
        pinned: false,
      },
    };
  }

  private freeTimes(query: Query): Promise<Free[]> {
    return Promise.all(
      query.candidates.map(async (resource) => {
        try {
          const view = await this.availability.execute({
            businessId: this.context.businessId,
            resourceId: resource.id,
            serviceId: query.service.id,
            date: query.date,
            partySize: query.partySize ?? undefined,
          });
          return { resource, slots: view.slots };
        } catch (error) {
          // Una regla del negocio (sin horario, sin el servicio...) = sin lugar.
          if (error instanceof ServerException) return { resource, slots: [] };
          throw error;
        }
      }),
    );
  }
}

function describeResource(resource: CatalogResource): string {
  const details = [
    resource.capacity ? `hasta ${resource.capacity}` : null,
    resource.zone,
  ].filter(Boolean);
  return `${resource.ref} ${resource.name}${details.length ? ` (${details.join(', ')})` : ''}`;
}
