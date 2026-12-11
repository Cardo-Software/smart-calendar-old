import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  AppointmentView,
  CreateAppointmentRequest,
} from '../../../api/appointments.api';
import { AppointmentsRepository } from '../appointments.repository';

@Injectable({ providedIn: 'root' })
export class CreateAppointmentUseCase {
  private readonly repository = inject(AppointmentsRepository);

  execute(request: CreateAppointmentRequest): Observable<AppointmentView> {
    return this.repository.create(request);
  }
}
