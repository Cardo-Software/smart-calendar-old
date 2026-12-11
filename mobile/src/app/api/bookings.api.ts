import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  Booking,
  BookingScope,
  CreateBookingRequest,
  RescheduleBookingRequest,
} from './bookings.types';

/**
 * Las reservas del cliente que ha iniciado sesión.
 *
 * Todas cuelgan de `/me`: el backend saca de la sesión quién reserva y en qué
 * negocio, y una reserva ajena responde 404 en vez de 403, para no confirmar
 * que existe.
 */
@Injectable({ providedIn: 'root' })
export class BookingsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/me/bookings`;

  create(request: CreateBookingRequest): Observable<Booking> {
    return this.http.post<Booking>(this.baseUrl, request);
  }

  list(scope: BookingScope): Observable<Booking[]> {
    const params = new HttpParams().set('scope', scope);

    return this.http.get<Booking[]>(this.baseUrl, { params });
  }

  get(bookingId: string): Observable<Booking> {
    return this.http.get<Booking>(`${this.baseUrl}/${bookingId}`);
  }

  confirm(bookingId: string): Observable<Booking> {
    return this.http.patch<Booking>(`${this.baseUrl}/${bookingId}/confirm`, {});
  }

  cancel(bookingId: string): Observable<Booking> {
    return this.http.patch<Booking>(`${this.baseUrl}/${bookingId}/cancel`, {});
  }

  reschedule(
    bookingId: string,
    request: RescheduleBookingRequest,
  ): Observable<Booking> {
    return this.http.patch<Booking>(
      `${this.baseUrl}/${bookingId}/reschedule`,
      request,
    );
  }
}
