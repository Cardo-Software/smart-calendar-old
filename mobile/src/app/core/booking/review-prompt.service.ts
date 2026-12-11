import { Injectable, inject, signal } from '@angular/core';

import { BookingsApi } from '../../api/bookings.api';
import type { Booking, BookingStatus } from '../../api/bookings.types';
import { BusinessContextService } from '../services/business-context.service';
import { SessionService } from '../services/session.service';
import { StorageService } from '../services/storage.service';

/** Margen tras el fin de la cita antes de preguntar, como en la web. */
export const REVIEW_DELAY_MINUTES = 5;

/** Pasada una semana la visita ya no está fresca y preguntar queda raro. */
export const REVIEW_WINDOW_DAYS = 7;

/** Las citas que el cliente calificó con estrellas en "Mis citas". */
export const RATED_KEY = 'sc.ratedAppointments';

/** Las citas por las que ya se le preguntó al volver. */
const ASKED_KEY = 'sc.reviewAsked';

/** Cuántas se recuerdan; de sobra para no repetir la pregunta. */
const REMEMBERED = 20;

/** Sólo se pide reseña de una visita atendida: ni cancelada ni sin asistencia. */
const REVIEWABLE: readonly BookingStatus[] = ['CONFIRMED', 'COMPLETED'];

/** Fin de la cita en la hora del teléfono, como el resto de la app. */
function endsAt(booking: Booking): number {
  return new Date(`${booking.date}T${booking.endTime}`).getTime();
}

/**
 * La visita más reciente que ya terminó (con su margen), sigue fresca y no se
 * ha preguntado ni calificado; `null` si no hay ninguna. Las mismas reglas
 * que la web.
 */
export function bookingDueForReview(
  bookings: readonly Booking[],
  options: { now: Date; skip: readonly string[] },
): Booking | null {
  const now = options.now.getTime();
  const oldest = now - REVIEW_WINDOW_DAYS * 24 * 60 * 60_000;

  return (
    bookings
      .filter(
        (booking) =>
          REVIEWABLE.includes(booking.status) &&
          !options.skip.includes(booking.id),
      )
      .map((booking) => ({ booking, ended: endsAt(booking) }))
      .filter(
        ({ ended }) =>
          ended + REVIEW_DELAY_MINUTES * 60_000 <= now && ended >= oldest,
      )
      .sort((a, b) => b.ended - a.ended)[0]?.booking ?? null
  );
}

/**
 * La invitación a calificar en Google cuando el cliente vuelve a la app
 * después de su cita, como el anuncio de la web. Todo vive en el teléfono: el
 * backend no lleva reseñas.
 *
 * Se mira una sola vez por sesión de cliente en cada negocio; entrar con otra
 * cuenta, o en otro negocio, vuelve a mirar.
 */
@Injectable({ providedIn: 'root' })
export class ReviewPromptService {
  private readonly bookingsApi = inject(BookingsApi);
  private readonly businessContext = inject(BusinessContextService);
  private readonly session = inject(SessionService);
  private readonly storage = inject(StorageService);

  private readonly bookingSignal = signal<Booking | null>(null);

  /** Negocio y cliente ya consultados; `null` = sin consultar. */
  private checkedFor: string | null = null;

  /** La visita sobre la que preguntar ahora mismo, si la hay. */
  readonly booking = this.bookingSignal.asReadonly();

  /** Busca una visita terminada por la que preguntar, una vez por sesión. */
  check(): void {
    const key = this.sessionKey();

    if (!key || this.checkedFor === key) {
      return;
    }

    this.checkedFor = key;
    this.bookingSignal.set(null);

    this.bookingsApi.list('past').subscribe({
      next: (bookings) => {
        if (this.checkedFor !== key) {
          return;
        }

        this.bookingSignal.set(
          bookingDueForReview(bookings, {
            now: new Date(),
            skip: [...this.read(ASKED_KEY), ...this.read(RATED_KEY)],
          }),
        );
      },
      // Sin lista no hay a quién preguntar; la próxima vez se reintenta.
      error: () => (this.checkedFor = null),
    });
  }

  /** Cierra la invitación y no vuelve a preguntar por esa visita. */
  dismiss(): void {
    const booking = this.bookingSignal();

    if (booking) {
      const kept = [
        booking.id,
        ...this.read(ASKED_KEY).filter((id) => id !== booking.id),
      ];

      this.storage.set(ASKED_KEY, JSON.stringify(kept.slice(0, REMEMBERED)));
    }

    this.bookingSignal.set(null);
  }

  private sessionKey(): string | null {
    if (!this.businessContext.isClientHere()) {
      return null;
    }

    return `${this.businessContext.slug()}:${this.session.user()?.id ?? ''}`;
  }

  private read(key: string): string[] {
    const raw = this.storage.get(key);

    if (!raw) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  }
}
