import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  AppointmentView,
  RescheduleAppointmentRequest,
} from '../../../api/appointments.api';
import { AppointmentsRepository } from '../appointments.repository';

@Injectable({ providedIn: 'root' })
export class RescheduleAppointmentUseCase {
  private readonly repository = inject(AppointmentsRepository);

  execute(
    appointmentId: string,
    request: RescheduleAppointmentRequest,
  ): Observable<AppointmentView> {
    return this.repository.reschedule(appointmentId, request);
  }
}
