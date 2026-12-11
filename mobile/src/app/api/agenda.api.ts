import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  CounterRescheduleRequest,
  CreateCounterBookingRequest,
  DayBookingsQuery,
  RangeBookingsQuery,
} from './agenda.types';
import type { Booking } from './bookings.types';

/**
 * Las reservas vistas desde el mostrador: las de todo el negocio, no las de
 * un cliente. Es la misma entidad que en `/me/bookings`, con el alcance
 * abierto y dos estados más que sólo el negocio puede poner.
 */
@Injectable({ providedIn: 'root' })
export class AgendaApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/bookings`;

  /** La agenda de un día. */
  day(query: DayBookingsQuery): Observable<Booking[]> {
    let params = new HttpParams().set('date', query.date);

    if (query.resourceId) {
      params = params.set('resourceId', query.resourceId);
    }

    return this.http.get<Booking[]>(this.baseUrl, { params });
  }

  /** Varios días de una vez, para pintar la semana. */
  range(query: RangeBookingsQuery): Observable<Booking[]> {
    let params = new HttpParams()
      .set('from', query.from)
      .set('to', query.to);

    if (query.resourceId) {
      params = params.set('resourceId', query.resourceId);
    }

    return this.http.get<Booking[]>(`${this.baseUrl}/range`, { params });
  }

  get(bookingId: string): Observable<Booking> {
    return this.http.get<Booking>(`${this.baseUrl}/${bookingId}`);
  }

  create(request: CreateCounterBookingRequest): Observable<Booking> {
    return this.http.post<Booking>(this.baseUrl, request);
  }

  confirm(bookingId: string): Observable<Booking> {
    return this.status(bookingId, 'confirm');
  }

  cancel(bookingId: string): Observable<Booking> {
    return this.status(bookingId, 'cancel');
  }

  /** La atendió: cierra la reserva cuando el día ya pasó. */
  complete(bookingId: string): Observable<Booking> {
    return this.status(bookingId, 'complete');
  }

  /** No se presentó. Igual que completar, pero deja constancia. */
  noShow(bookingId: string): Observable<Booking> {
    return this.status(bookingId, 'no-show');
  }

  reschedule(
    bookingId: string,
    request: CounterRescheduleRequest,
  ): Observable<Booking> {
    return this.http.patch<Booking>(
      `${this.baseUrl}/${bookingId}/reschedule`,
      request,
    );
  }

  /**
   * Le pide al cliente por correo que confirme, reagende o cancele. No cambia
   * el estado: la reserva sigue pendiente hasta que él conteste.
   */
  requestConfirmation(bookingId: string): Observable<Booking> {
    return this.http.post<Booking>(
      `${this.baseUrl}/${bookingId}/request-confirmation`,
      {},
    );
  }

  private status(bookingId: string, action: string): Observable<Booking> {
    return this.http.patch<Booking>(
      `${this.baseUrl}/${bookingId}/${action}`,
      {},
    );
  }
}
