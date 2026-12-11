import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { clean } from '../../common/envelope';
import type {
  Booking,
  CreateBookingPayload,
  RescheduleBookingPayload,
} from '../../core/domain/bookings/bookings.models';
import {
  localErrorContext,
  silentErrorContext,
} from '../../core/infrastructure/http-context.tokens';

export type DeskBookingAction = 'confirm' | 'cancel' | 'complete' | 'no-show';

/** Agenda del negocio (mostrador). El portal del cliente usa MeService. */
@Injectable({ providedIn: 'root' })
export class BookingsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/bookings`;

  /**
   * GET /bookings?date&resourceId — agenda del día. `silent`: el refresco
   * de un aviso en vivo, que si falla no avisa.
   */
  listDay(date: string, resourceId?: string, silent = false): Observable<Booking[]> {
    return this.http.get<Booking[]>(this.base, {
      params: new HttpParams({ fromObject: clean({ date, resourceId }) }),
      context: silent ? silentErrorContext() : undefined,
    });
  }

  /** GET /bookings/range?from&to — vista semanal. */
  listRange(from: string, to: string, resourceId?: string, silent = false): Observable<Booking[]> {
    return this.http.get<Booking[]>(`${this.base}/range`, {
      params: new HttpParams({ fromObject: clean({ from, to, resourceId }) }),
      context: silent ? silentErrorContext() : undefined,
    });
  }

  get(bookingId: string): Observable<Booking> {
    return this.http.get<Booking>(`${this.base}/${bookingId}`);
  }

  create(payload: CreateBookingPayload): Observable<Booking> {
    return this.http.post<Booking>(this.base, payload, { context: localErrorContext() });
  }

  /** PATCH /bookings/:id/{confirm,cancel,complete,no-show} */
  changeStatus(bookingId: string, action: DeskBookingAction): Observable<Booking> {
    return this.http.patch<Booking>(`${this.base}/${bookingId}/${action}`, null, {
      context: localErrorContext(),
    });
  }

  reschedule(bookingId: string, payload: RescheduleBookingPayload): Observable<Booking> {
    return this.http.patch<Booking>(`${this.base}/${bookingId}/reschedule`, payload, {
      context: localErrorContext(),
    });
  }

  /** POST /bookings/:id/request-confirmation — reenvía el correo con enlaces. */
  requestConfirmation(bookingId: string): Observable<Booking> {
    return this.http.post<Booking>(`${this.base}/${bookingId}/request-confirmation`, null, {
      context: localErrorContext(),
    });
  }
}
