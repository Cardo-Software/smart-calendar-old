import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { AppointmentView } from '../../../api/appointments.api';
import { AppointmentsRepository } from '../appointments.repository';

@Injectable({ providedIn: 'root' })
export class RequestConfirmationUseCase {
  private readonly repository = inject(AppointmentsRepository);

  execute(appointmentId: string): Observable<AppointmentView> {
    return this.repository.requestConfirmation(appointmentId);
  }
}
