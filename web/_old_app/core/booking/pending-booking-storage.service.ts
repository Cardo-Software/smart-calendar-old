import { Injectable } from '@angular/core';

import type { PendingBookingDraft } from './pending-booking-draft';

const PENDING_BOOKING_KEY = 'booking.pendingDraft';

/**
 * Guarda la selección de un visitante sin cuenta (barbero, servicio, fecha,
 * hora) cuando debe iniciar sesión para confirmar, así el flujo la recupera
 * al volver ya autenticado en vez de hacerlo empezar de cero.
 *
 * sessionStorage, no localStorage: igual que la sesión, no debe sobrevivir a
 * un cierre de pestaña.
 */
@Injectable({ providedIn: 'root' })
export class PendingBookingStorageService {
  save(draft: PendingBookingDraft): void {
    sessionStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify(draft));
  }

  /** Hay una reserva a medias esperando sesión, sin consumirla. */
  has(): boolean {
    return sessionStorage.getItem(PENDING_BOOKING_KEY) !== null;
  }

  /** Lee y limpia: la selección sólo debe aplicarse una vez. */
  takeAndClear(): PendingBookingDraft | null {
    const raw = sessionStorage.getItem(PENDING_BOOKING_KEY);
    sessionStorage.removeItem(PENDING_BOOKING_KEY);

    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as PendingBookingDraft;
    } catch {
      return null;
    }
  }
}
