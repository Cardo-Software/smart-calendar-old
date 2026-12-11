import type { HttpRequest } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import {
  type Observable,
  catchError,
  map,
  shareReplay,
  throwError,
} from 'rxjs';

import type { ApiError } from '../../api/api-error.types';
import type {
  Booking,
  BookingScope,
  BookingStatus,
  CreateBookingRequest,
  RescheduleBookingRequest,
} from '../../api/bookings.types';
import type {
  MyProfile,
  UpdateMyProfileRequest,
} from '../../api/profile.types';
import { PublicBusinessApi } from '../../api/public-business.api';
import type {
  PublicBusiness,
  PublicResource,
  PublicService,
} from '../../api/public-business.types';
import { environment } from '../../../environments/environment';
import { shiftCalendarDay, today } from '../../shared/utils/calendar-day';
import { BusinessContextService } from './business-context.service';

/** Todo lo del cliente con sesión cuelga de aquí: sus citas y su ficha. */
const ME_URL = `${environment.apiUrl}/me`;

const BOOKING_PATH = /^\/bookings\/([^/]+)(?:\/(confirm|cancel|reschedule))?$/;

/** Con quién "entra" el dueño en la vista de cliente. */
const SAMPLE_PROFILE: MyProfile = {
  id: 'cliente-ejemplo',
  name: 'Cliente de ejemplo',
  phone: '+525512345678',
  email: 'cliente@example.com',
  emailVerified: true,
  hasPassword: false,
};

/** Lo que responde la vista y, si algo cambió, el aviso con que lo cuenta. */
export interface SandboxReply {
  body: unknown;
  notice: string | null;
}

interface SandboxState {
  shopWindow: PublicBusiness;
  bookings: Booking[];
}

/** Una cita de ejemplo antes de armarla: con quién, qué, cuándo y cómo va. */
interface SampleBooking {
  resource: PublicResource;
  service: PublicService;
  date: string;
  startTime: string;
  status: BookingStatus;
}

/**
 * Lo que el backend le respondería al cliente de ejemplo de la vista de
 * cliente, pero en memoria: sus citas y su ficha.
 *
 * Así las pantallas del cliente con sesión —Mis citas, Perfil, reservar— se
 * recorren tal cual, sin una cuenta de verdad y sin que nada llegue al
 * servidor: reservar, cancelar o cambiar de hora funciona, se ve, y al salir
 * de la vista se olvida.
 *
 * Las citas de ejemplo no son inventadas del todo: salen del escaparate del
 * negocio, con quien atiende de verdad y los servicios que ofrece. Un negocio
 * a medio montar, sin nadie que ofrezca nada, no tiene ninguna: es lo que
 * vería un cliente suyo.
 */
@Injectable({ providedIn: 'root' })
export class ClientPreviewSandbox {
  private readonly publicApi = inject(PublicBusinessApi);
  private readonly businessContext = inject(BusinessContextService);

  private readonly profileSignal = signal<MyProfile>(SAMPLE_PROFILE);

  private session: { slug: string; state$: Observable<SandboxState> } | null =
    null;

  private lastId = 0;

  /** La ficha del cliente de ejemplo, con lo que se haya cambiado en Perfil. */
  readonly profile = this.profileSignal.asReadonly();

  /** Es una petición del cliente con sesión, de las que responde la vista. */
  answers(url: string): boolean {
    return url === ME_URL || url.startsWith(`${ME_URL}/`);
  }

  handle(request: HttpRequest<unknown>): Observable<SandboxReply> {
    return this.state().pipe(map((state) => this.reply(state, request)));
  }

  /** Olvida lo hecho: la próxima vista empieza con las citas de ejemplo. */
  reset(): void {
    this.session = null;
    this.profileSignal.set(SAMPLE_PROFILE);
  }

  /**
   * El estado de la vista, que se arma una vez con el escaparate. Compartido:
   * Mis citas pide la lista varias veces al abrirse, y todas tienen que ver
   * las mismas citas, no otras recién inventadas.
   */
  private state(): Observable<SandboxState> {
    const slug = this.businessContext.slug();

    if (this.session?.slug !== slug) {
      this.session = {
        slug,
        state$: this.publicApi.get(slug).pipe(
          map((shopWindow) => ({
            shopWindow,
            bookings: this.sampleBookings(shopWindow),
          })),
          catchError((error: unknown) => {
            // Sin escaparate no hay con qué armarla: se reintenta la próxima.
            this.session = null;
            return throwError(() => error);
          }),
          shareReplay(1),
        ),
      };
    }

    return this.session.state$;
  }

  private reply(
    state: SandboxState,
    request: HttpRequest<unknown>,
  ): SandboxReply {
    const path = request.url.slice(ME_URL.length);

    if (path === '') {
      return request.method === 'PATCH'
        ? this.updateProfile(request.body as UpdateMyProfileRequest)
        : { body: this.profileSignal(), notice: null };
    }

    if (path === '/bookings') {
      return request.method === 'POST'
        ? this.create(state, request.body as CreateBookingRequest)
        : {
            body: this.list(
              state,
              request.params.get('scope') as BookingScope | null,
            ),
            notice: null,
          };
    }

    const match = BOOKING_PATH.exec(path);

    if (!match) {
      throw previewError(
        'PREVIEW_UNAVAILABLE',
        'Esto no se puede probar en la vista de cliente.',
      );
    }

    const booking = state.bookings.find((item) => item.id === match[1]);

    if (!booking) {
      throw previewError(
        'PREVIEW_NOT_FOUND',
        'Esa cita de ejemplo ya no existe.',
      );
    }

    switch (match[2]) {
      case 'confirm':
        return this.change(state, booking, { status: 'CONFIRMED' });
      case 'cancel':
        return this.change(state, booking, { status: 'CANCELLED' });
      case 'reschedule': {
        const { date, startTime } = request.body as RescheduleBookingRequest;

        return this.change(state, booking, {
          date,
          startTime,
          endTime: addMinutes(startTime, booking.service.durationMinutes),
        });
      }
      default:
        return { body: booking, notice: null };
    }
  }

  /** Como el backend: próximas las que no han empezado, pasadas las terminadas. */
  private list(state: SandboxState, scope: BookingScope | null): Booking[] {
    const now = Date.now();
    const startsAt = (booking: Booking) => at(booking.date, booking.startTime);
    const endsAt = (booking: Booking) => at(booking.date, booking.endTime);
    const soonestFirst = (a: Booking, b: Booking) => startsAt(a) - startsAt(b);
    const latestFirst = (a: Booking, b: Booking) => startsAt(b) - startsAt(a);

    switch (scope ?? 'upcoming') {
      case 'upcoming':
        return state.bookings
          .filter((booking) => startsAt(booking) >= now)
          .sort(soonestFirst);
      case 'past':
        return state.bookings
          .filter((booking) => endsAt(booking) < now)
          .sort(latestFirst);
      default:
        return [...state.bookings].sort(latestFirst);
    }
  }

  private create(
    state: SandboxState,
    request: CreateBookingRequest,
  ): SandboxReply {
    const resource = state.shopWindow.resources.find(
      (item) => item.id === request.resourceId,
    );
    const service = state.shopWindow.services.find(
      (item) => item.id === request.serviceId,
    );

    if (!resource || !service) {
      throw previewError(
        'PREVIEW_NOT_FOUND',
        'Eso ya no está en el catálogo del negocio.',
      );
    }

    const booking: Booking = {
      ...this.booking(state.shopWindow, {
        resource,
        service,
        date: request.date,
        startTime: request.startTime,
        status: 'PENDING',
      }),
      partySize: request.partySize ?? null,
      notes: request.notes ?? null,
    };

    state.bookings = [...state.bookings, booking];

    return {
      body: booking,
      notice: 'Es una cita de ejemplo: no llega a tu agenda.',
    };
  }

  /** Una copia con el cambio, no la misma cita tocada: la pantalla lo nota. */
  private change(
    state: SandboxState,
    booking: Booking,
    changes: Partial<Booking>,
  ): SandboxReply {
    const updated: Booking = { ...booking, ...changes };

    state.bookings = state.bookings.map((item) =>
      item.id === booking.id ? updated : item,
    );

    return {
      body: updated,
      notice: 'Es un cambio de ejemplo: tu agenda no se toca.',
    };
  }

  private updateProfile(request: UpdateMyProfileRequest): SandboxReply {
    const current = this.profileSignal();
    const profile: MyProfile = {
      ...current,
      name: request.name ?? current.name,
      phone: request.phone ?? current.phone,
      email: request.email === undefined ? current.email : request.email,
    };

    this.profileSignal.set(profile);

    return { body: profile, notice: 'Es un cambio de ejemplo: no se guarda.' };
  }

  /**
   * Tres citas con quien atiende de verdad: una por confirmar mañana, otra
   * confirmada para la semana que viene y una de hace unos días, que es la
   * que enseña cómo se le pide la reseña al cliente.
   */
  private sampleBookings(shopWindow: PublicBusiness): Booking[] {
    const offers = shopWindow.resources.flatMap((resource) =>
      shopWindow.services
        .filter((service) => resource.serviceIds.includes(service.id))
        .map((service) => ({ resource, service })),
    );

    if (offers.length === 0) {
      return [];
    }

    const offer = (index: number) => offers[index % offers.length];
    const day = today();
    const samples: SampleBooking[] = [
      {
        ...offer(0),
        date: shiftCalendarDay(day, 1),
        startTime: '10:00',
        status: 'PENDING',
      },
      {
        ...offer(1),
        date: shiftCalendarDay(day, 6),
        startTime: '17:30',
        status: 'CONFIRMED',
      },
      {
        ...offer(2),
        date: shiftCalendarDay(day, -3),
        startTime: '12:00',
        status: 'CONFIRMED',
      },
    ];

    return samples.map((sample) => this.booking(shopWindow, sample));
  }

  private booking(shopWindow: PublicBusiness, sample: SampleBooking): Booking {
    const profile = this.profileSignal();
    const { resource, service } = sample;

    return {
      // Distinto en cada vista: las citas calificadas se apuntan en el
      // teléfono por id, y una de ejemplo ya calificada no volvería a pedir
      // la reseña la siguiente vez.
      id: `ejemplo-${Date.now().toString(36)}-${++this.lastId}`,
      status: sample.status,
      date: sample.date,
      startTime: sample.startTime,
      endTime: addMinutes(sample.startTime, service.durationMinutes),
      // En un restaurante se reserva para varios; en lo demás no aplica.
      partySize: shopWindow.type === 'RESTAURANT' ? 2 : null,
      notes: null,
      client: {
        id: profile.id,
        name: profile.name,
        phone: profile.phone,
        email: profile.email,
      },
      resource: { id: resource.id, name: resource.name, kind: resource.kind },
      service: {
        id: service.id,
        name: service.name,
        durationMinutes: service.durationMinutes,
        price: service.price,
      },
      reminderSentAt: null,
    };
  }
}

/** Milisegundos de un día y una hora del negocio, para ordenar y comparar. */
function at(day: string, time: string): number {
  const [year, month, date] = day.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);

  return new Date(year, month - 1, date, hours, minutes).getTime();
}

/** "10:00" + 45 → "10:45". */
function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number);
  const total = hours * 60 + mins + minutes;
  const pad = (value: number) => `${value}`.padStart(2, '0');

  return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
}

/** El mismo error que da el backend, para que la pantalla lo enseñe igual. */
function previewError(code: string, message: string): ApiError {
  return {
    type: 'NOT_FOUND',
    action: 'PREVIEW',
    code,
    message,
    parameters: {},
  };
}
