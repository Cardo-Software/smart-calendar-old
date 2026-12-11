import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  Booking,
  BookingListScope,
  CreateBookingPayload,
  RescheduleBookingPayload,
} from '../../core/domain/bookings/bookings.models';
import type { DeletionRequestResult } from '../../core/domain/account/account.models';
import type {
  BookingAssistantReply,
  BookingAssistantState,
} from '../../core/domain/me/booking-assistant.models';
import type { LoyaltyCard } from '../../core/domain/loyalty/loyalty.models';
import type { MyProfile, UpdateMyProfilePayload } from '../../core/domain/me/me.models';
import {
  localErrorContext,
  silentErrorContext,
} from '../../core/infrastructure/http-context.tokens';

/** Portal del cliente: su perfil y sus reservas dentro del negocio. */
@Injectable({ providedIn: 'root' })
export class MeService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/me`;

  profile(): Observable<MyProfile> {
    return this.http.get<MyProfile>(this.base);
  }

  updateProfile(payload: UpdateMyProfilePayload): Observable<MyProfile> {
    return this.http.patch<MyProfile>(this.base, payload, { context: localErrorContext() });
  }

  /** POST /me/resend-verification — reenvía el código que confirma el correo. */
  resendVerification(): Observable<void> {
    return this.http.post<void>(`${this.base}/resend-verification`, null, {
      context: localErrorContext(),
    });
  }

  /** POST /me/verify-email — los 6 dígitos que llegaron al correo nuevo. */
  verifyEmail(code: string): Observable<MyProfile> {
    return this.http.post<MyProfile>(
      `${this.base}/verify-email`,
      { code },
      { context: localErrorContext() },
    );
  }

  /** POST /me/delete-account — pide la baja; la contraseña sólo si la tiene. */
  requestDeletion(password?: string): Observable<DeletionRequestResult> {
    return this.http.post<DeletionRequestResult>(
      `${this.base}/delete-account`,
      { password },
      { context: localErrorContext() },
    );
  }

  /** `silent`: el refresco de un aviso en vivo, que si falla no avisa. */
  bookings(scope: BookingListScope, silent = false): Observable<Booking[]> {
    return this.http.get<Booking[]>(`${this.base}/bookings`, {
      params: new HttpParams({ fromObject: { scope } }),
      context: silent ? silentErrorContext() : undefined,
    });
  }

  /** GET /me/loyalty — sus tarjetas de sellos; si falla, la página sigue sin ellas. */
  loyalty(): Observable<LoyaltyCard[]> {
    return this.http.get<LoyaltyCard[]>(`${this.base}/loyalty`, {
      context: silentErrorContext(),
    });
  }

  /** GET /me/bookings/:id — una reserva suya que no está en la lista abierta. */
  booking(bookingId: string): Observable<Booking> {
    return this.http.get<Booking>(`${this.base}/bookings/${bookingId}`, {
      context: silentErrorContext(),
    });
  }

  book(payload: CreateBookingPayload): Observable<Booking> {
    return this.http.post<Booking>(`${this.base}/bookings`, payload, {
      context: localErrorContext(),
    });
  }

  cancel(bookingId: string): Observable<Booking> {
    return this.http.patch<Booking>(`${this.base}/bookings/${bookingId}/cancel`, null, {
      context: localErrorContext(),
    });
  }

  confirm(bookingId: string): Observable<Booking> {
    return this.http.patch<Booking>(`${this.base}/bookings/${bookingId}/confirm`, null, {
      context: localErrorContext(),
    });
  }

  reschedule(bookingId: string, payload: RescheduleBookingPayload): Observable<Booking> {
    return this.http.patch<Booking>(`${this.base}/bookings/${bookingId}/reschedule`, payload, {
      context: localErrorContext(),
    });
  }

  /** GET /me/assistant — lo que lleva hablado este mes con el asistente. */
  assistant(): Observable<BookingAssistantState> {
    return this.http.get<BookingAssistantState>(`${this.base}/assistant`, {
      context: localErrorContext(),
    });
  }

  /** POST /me/assistant — una pregunta nueva; cuenta para el tope del mes. */
  askAssistant(text: string): Observable<BookingAssistantReply> {
    return this.http.post<BookingAssistantReply>(
      `${this.base}/assistant`,
      { text },
      { context: localErrorContext() },
    );
  }
}
