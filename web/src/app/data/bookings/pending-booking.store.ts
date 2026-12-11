import { Injectable } from '@angular/core';

import type { PendingBookingDraft } from '../../core/domain/bookings/bookings.models';

const KEY = 'smartcalendar.pendingBooking';

/**
 * Guarda la selección de un visitante sin cuenta (recurso, servicio, fecha,
 * hora) cuando debe iniciar sesión para confirmar, y la devuelve una sola vez
 * al volver autenticado. sessionStorage: no sobrevive a la pestaña.
 */
@Injectable({ providedIn: 'root' })
export class PendingBookingStore {
  save(draft: PendingBookingDraft): void {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(draft));
    } catch {
      // Sin almacenamiento el visitante simplemente vuelve a elegir.
    }
  }

  peek(): PendingBookingDraft | null {
    try {
      const raw = sessionStorage.getItem(KEY);

      return raw ? (JSON.parse(raw) as PendingBookingDraft) : null;
    } catch {
      return null;
    }
  }

  /** Lee y limpia: la selección sólo debe aplicarse una vez. */
  take(): PendingBookingDraft | null {
    const draft = this.peek();

    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // nada que limpiar
    }

    return draft;
  }
}
