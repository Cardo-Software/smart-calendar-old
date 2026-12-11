import { Injectable, inject } from '@angular/core';

import { today } from '../../shared/utils/calendar-day';
import { SessionService } from '../services/session.service';
import { StorageService } from '../services/storage.service';
import type { PendingBookingDraft } from './pending-booking-draft';

const PENDING_BOOKING_KEY = 'sc.pendingBooking';

/**
 * Guarda lo que un visitante eligió —barbero, servicio, día y hora— cuando al
 * confirmar se le pide cuenta, para que al volver ya identificado no tenga que
 * recorrer el asistente otra vez.
 *
 * En `localStorage` y no en el almacenamiento de sesión como en la web: aquí
 * crear la cuenta puede llevarse al usuario fuera de la app —a buscar un
 * correo, a atender una llamada— y el WebView es libre de descartar por el
 * camino lo que sólo dura la sesión. Justo entonces es cuando el borrador
 * tiene que seguir ahí.
 *
 * Por eso mismo puede quedarse olvidado durante días, así que al leerlo se
 * descarta lo que ya no sirve: un borrador de ayer ofrecería una hora que
 * nadie puede reservar.
 */
@Injectable({ providedIn: 'root' })
export class PendingBookingService {
  private readonly storage = inject(StorageService);
  private readonly session = inject(SessionService);

  save(draft: PendingBookingDraft): void {
    this.storage.set(PENDING_BOOKING_KEY, JSON.stringify(draft));
  }

  /** Hay una reserva esperando sesión, sin consumirla. */
  has(): boolean {
    return this.read() !== null;
  }

  /**
   * Lee y limpia: un borrador se retoma una vez y deja de existir. Sólo lo
   * devuelve si es del negocio `slug`; uno de otro local ya no se va a
   * retomar, así que también se tira.
   */
  takeAndClear(slug: string): PendingBookingDraft | null {
    const draft = this.read();
    this.clear();

    return draft?.slug === slug ? draft : null;
  }

  clear(): void {
    this.storage.remove(PENDING_BOOKING_KEY);
  }

  /**
   * A dónde va la app en cuanto alguien entra o se registra. Una reserva a
   * medias manda sobre la pantalla de inicio: quien acaba de crear la cuenta
   * no venía a ver su panel, venía a confirmar esa cita. Quien atiende el
   * local no reserva para sí mismo, así que para él no hay nada que retomar.
   *
   * `returnUrl` es la pantalla a la que iba el cliente cuando se le pidió
   * entrar, como sus citas desde el enlace del correo. Sólo vale si es de sus
   * pestañas en su negocio: lo que llega en la URL no decide otra cosa.
   */
  nextUrlAfterAuth(returnUrl?: string): string {
    const slug = this.session.business()?.slug;
    const draft = this.read();

    if (this.session.isBusiness() || !slug) {
      return this.session.homeUrl();
    }

    if (draft && draft.slug === slug) {
      return `/n/${slug}/tabs/reservar`;
    }

    return returnUrl?.startsWith(`/n/${slug}/tabs/`)
      ? returnUrl
      : this.session.homeUrl();
  }

  /**
   * El borrador guardado, o nada si no lo hay, si no es lo que se guardó o si
   * su día ya pasó. En los tres casos se borra: lo que no se puede retomar
   * sólo sirve para mandar al usuario a un asistente que no reconoce.
   */
  private read(): PendingBookingDraft | null {
    const raw = this.storage.get(PENDING_BOOKING_KEY);

    if (!raw) {
      return null;
    }

    const draft = this.parse(raw);

    if (!draft || draft.date < today()) {
      this.clear();
      return null;
    }

    return draft;
  }

  private parse(raw: string): PendingBookingDraft | null {
    try {
      const value = JSON.parse(raw) as Partial<PendingBookingDraft>;

      return typeof value.slug === 'string' &&
        typeof value.barberId === 'string' &&
        typeof value.serviceId === 'string' &&
        typeof value.date === 'string' &&
        typeof value.startTime === 'string' &&
        (value.partySize === undefined || typeof value.partySize === 'number')
        ? (value as PendingBookingDraft)
        : null;
    } catch {
      return null;
    }
  }
}
