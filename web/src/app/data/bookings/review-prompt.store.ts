import { Injectable, effect, inject, signal, untracked } from '@angular/core';

import { addDays, nowIn, parseDateString, toMinutes } from '../../common/dates';
import type { Booking, BookingStatus } from '../../core/domain/bookings/bookings.models';
import { AuthStore } from '../auth/auth.store';
import { MeService } from '../me/me.service';
import { readAskedReviews, rememberAskedReview } from './review-asked-storage';

/** Margen tras el fin de la cita antes de preguntar: una cita de 1 a 2 se pregunta a las 2:05. */
export const REVIEW_DELAY_MINUTES = 5;

/** Pasada una semana la visita ya no está fresca y preguntar queda raro. */
export const REVIEW_WINDOW_DAYS = 7;

/** Sólo se pide reseña de una visita atendida: ni cancelada ni sin asistencia. */
const REVIEWABLE: readonly BookingStatus[] = ['CONFIRMED', 'COMPLETED'];

export interface ReviewCandidateOptions {
  /** "Ahora" en la zona del negocio, no en la del navegador. */
  now: Date;
  /** Reservas por las que ya se preguntó. */
  asked: readonly string[];
}

/** Fin de la reserva como Date local, comparable con `nowIn(timezone)`. */
function endsAt(booking: Booking): Date {
  const end = parseDateString(booking.date);
  end.setMinutes(toMinutes(booking.endTime));

  return end;
}

/**
 * La visita más reciente que ya terminó (con su margen), sigue fresca y aún
 * no ha merecido la pregunta; `null` si no hay ninguna.
 */
export function bookingDueForReview(
  bookings: readonly Booking[],
  options: ReviewCandidateOptions,
): Booking | null {
  const now = options.now.getTime();
  const oldest = addDays(options.now, -REVIEW_WINDOW_DAYS).getTime();

  return (
    bookings
      .filter(
        (booking) => REVIEWABLE.includes(booking.status) && !options.asked.includes(booking.id),
      )
      .map((booking) => ({ booking, ended: endsAt(booking).getTime() }))
      .filter(({ ended }) => ended + REVIEW_DELAY_MINUTES * 60_000 <= now && ended >= oldest)
      // El servidor ya devuelve lo pasado de más nuevo a más viejo, pero la
      // regla no depende de ese orden.
      .sort((a, b) => b.ended - a.ended)[0]?.booking ?? null
  );
}

/**
 * Anuncio de reseña en Google: cuando el cliente vuelve a la página del
 * negocio después de su cita, se le ofrece calificarlo.
 *
 * Se consulta una sola vez por sesión de cliente; lo consultado pertenece a
 * ese cliente y a ese negocio, así que cambiar de sesión en la misma pestaña
 * lo descarta en lugar de enseñárselo a quien entre después.
 */
@Injectable({ providedIn: 'root' })
export class ReviewPromptStore {
  private readonly auth = inject(AuthStore);
  private readonly api = inject(MeService);

  private readonly _booking = signal<Booking | null>(null);
  /** Clave negocio:cliente ya consultada; `null` = sin consultar. */
  private readonly _checkedFor = signal<string | null>(null);

  /** Visita sobre la que preguntar ahora mismo, si la hay. */
  readonly booking = this._booking.asReadonly();

  constructor() {
    effect(() => {
      const key = this.sessionKey();

      untracked(() => {
        if (this._checkedFor() !== null && this._checkedFor() !== key) {
          this.reset();
        }
      });
    });
  }

  /** Busca una visita terminada por la que preguntar, una vez por sesión. */
  check(timeZone: string): void {
    const key = this.sessionKey();

    if (!key || this._checkedFor() === key) {
      return;
    }

    this._checkedFor.set(key);
    this.api.bookings('past').subscribe({
      next: (bookings) => {
        // Si la sesión cambió mientras la petición volaba, ya no es de este cliente.
        if (this._checkedFor() !== key) {
          return;
        }

        this._booking.set(
          bookingDueForReview(bookings, { now: nowIn(timeZone), asked: readAskedReviews() }),
        );
      },
      // Sin lista no hay nada que preguntar; se reintenta en la siguiente visita.
      error: () => this._checkedFor.set(null),
    });
  }

  /** Cierra el anuncio y no vuelve a preguntar por esa visita. */
  dismiss(): void {
    const booking = this._booking();

    if (booking) {
      rememberAskedReview(booking.id);
    }

    this._booking.set(null);
  }

  reset(): void {
    this._booking.set(null);
    this._checkedFor.set(null);
  }

  private sessionKey(): string | null {
    const user = this.auth.user();
    const business = this.auth.business();

    return user?.kind === 'CLIENT' && business ? `${business.id}:${user.id}` : null;
  }
}
