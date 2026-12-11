import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  AppointmentsApi,
  AppointmentView,
  CreateAppointmentRequest,
  MyAppointmentsScope,
  RescheduleAppointmentRequest,
} from '../../api/appointments.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class AppointmentsService extends AppointmentsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/appointments`;

  listByDay(date: string, barberId?: string): Observable<AppointmentView[]> {
    let params = new HttpParams().set('date', date);

    if (barberId) {
      params = params.set('barberId', barberId);
    }

    return this.http.get<AppointmentView[]>(this.baseUrl, { params });
  }

  getById(appointmentId: string): Observable<AppointmentView> {
    return this.http.get<AppointmentView>(`${this.baseUrl}/${appointmentId}`);
  }

  listMine(scope?: MyAppointmentsScope): Observable<AppointmentView[]> {
    const params = scope ? new HttpParams().set('scope', scope) : undefined;

    return this.http.get<AppointmentView[]>(`${API_BASE_URL}/me/appointments`, {
      params,
    });
  }

  create(request: CreateAppointmentRequest): Observable<AppointmentView> {
    return this.http.post<AppointmentView>(this.baseUrl, request);
  }

  confirm(appointmentId: string): Observable<AppointmentView> {
    return this.http.patch<AppointmentView>(
      `${this.baseUrl}/${appointmentId}/confirm`,
      {},
    );
  }

  requestConfirmation(appointmentId: string): Observable<AppointmentView> {
    return this.http.post<AppointmentView>(
      `${this.baseUrl}/${appointmentId}/request-confirmation`,
      {},
    );
  }

  cancel(appointmentId: string): Observable<AppointmentView> {
    return this.http.patch<AppointmentView>(
      `${this.baseUrl}/${appointmentId}/cancel`,
      {},
    );
  }

  reschedule(
    appointmentId: string,
    request: RescheduleAppointmentRequest,
  ): Observable<AppointmentView> {
    return this.http.patch<AppointmentView>(
      `${this.baseUrl}/${appointmentId}/reschedule`,
      request,
    );
  }
}
