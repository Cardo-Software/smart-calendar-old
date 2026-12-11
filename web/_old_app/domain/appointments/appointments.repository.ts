import type { Observable } from 'rxjs';

import type {
  AppointmentView,
  CreateAppointmentRequest,
  MyAppointmentsScope,
  RescheduleAppointmentRequest,
} from '../../api/appointments.api';

export abstract class AppointmentsRepository {
  abstract listByDay(date: string, barberId?: string): Observable<AppointmentView[]>;
  abstract getById(appointmentId: string): Observable<AppointmentView>;
  abstract listMine(scope?: MyAppointmentsScope): Observable<AppointmentView[]>;
  abstract create(request: CreateAppointmentRequest): Observable<AppointmentView>;
  abstract confirm(appointmentId: string): Observable<AppointmentView>;
  abstract requestConfirmation(appointmentId: string): Observable<AppointmentView>;
  abstract cancel(appointmentId: string): Observable<AppointmentView>;
  abstract reschedule(
    appointmentId: string,
    request: RescheduleAppointmentRequest,
  ): Observable<AppointmentView>;
}
