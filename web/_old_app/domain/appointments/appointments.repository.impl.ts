import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  AppointmentsApi,
  AppointmentView,
  CreateAppointmentRequest,
  MyAppointmentsScope,
  RescheduleAppointmentRequest,
} from '../../api/appointments.api';
import { AppointmentsRepository } from './appointments.repository';

@Injectable({ providedIn: 'root' })
export class AppointmentsRepositoryImpl extends AppointmentsRepository {
  private readonly api = inject(AppointmentsApi);

  listByDay(date: string, barberId?: string): Observable<AppointmentView[]> {
    return this.api.listByDay(date, barberId);
  }

  getById(appointmentId: string): Observable<AppointmentView> {
    return this.api.getById(appointmentId);
  }

  listMine(scope?: MyAppointmentsScope): Observable<AppointmentView[]> {
    return this.api.listMine(scope);
  }

  create(request: CreateAppointmentRequest): Observable<AppointmentView> {
    return this.api.create(request);
  }

  confirm(appointmentId: string): Observable<AppointmentView> {
    return this.api.confirm(appointmentId);
  }

  requestConfirmation(appointmentId: string): Observable<AppointmentView> {
    return this.api.requestConfirmation(appointmentId);
  }

  cancel(appointmentId: string): Observable<AppointmentView> {
    return this.api.cancel(appointmentId);
  }

  reschedule(
    appointmentId: string,
    request: RescheduleAppointmentRequest,
  ): Observable<AppointmentView> {
    return this.api.reschedule(appointmentId, request);
  }
}
