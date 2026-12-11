import type { Observable } from 'rxjs';

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';

export interface AppointmentView {
  id: string;
  status: AppointmentStatus;
  date: string;
  startTime: string;
  endTime: string;
  client: { id: string; name: string; phone: string };
  barber: { id: string; name: string };
  service: { id: string; name: string; durationMinutes: number };
}

export interface CreateAppointmentRequest {
  barberId: string;
  serviceId: string;
  date: string;
  startTime: string;
  /** Sólo lo envía el administrador; el cliente agenda para sí mismo. */
  clientId?: string;
}

export interface RescheduleAppointmentRequest {
  date: string;
  startTime: string;
  /** Sólo el administrador: pasarle la cita a otro barbero. */
  barberId?: string;
  /** Obligatorio si cambia el barbero; cada servicio es de uno solo. */
  serviceId?: string;
}

export type MyAppointmentsScope = 'all' | 'upcoming' | 'past';

export abstract class AppointmentsApi {
  abstract listByDay(date: string, barberId?: string): Observable<AppointmentView[]>;
  abstract getById(appointmentId: string): Observable<AppointmentView>;
  abstract listMine(scope?: MyAppointmentsScope): Observable<AppointmentView[]>;
  abstract create(request: CreateAppointmentRequest): Observable<AppointmentView>;
  abstract confirm(appointmentId: string): Observable<AppointmentView>;
  /** Pide al cliente por correo que confirme, reagende o cancele. No
   *  cambia el estado: la cita sigue pendiente hasta que él responda. */
  abstract requestConfirmation(appointmentId: string): Observable<AppointmentView>;
  abstract cancel(appointmentId: string): Observable<AppointmentView>;
  abstract reschedule(
    appointmentId: string,
    request: RescheduleAppointmentRequest,
  ): Observable<AppointmentView>;
}
