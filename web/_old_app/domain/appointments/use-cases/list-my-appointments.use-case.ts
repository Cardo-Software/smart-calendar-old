import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  AppointmentView,
  MyAppointmentsScope,
} from '../../../api/appointments.api';
import { AppointmentsRepository } from '../appointments.repository';

@Injectable({ providedIn: 'root' })
export class ListMyAppointmentsUseCase {
  private readonly repository = inject(AppointmentsRepository);

  execute(scope?: MyAppointmentsScope): Observable<AppointmentView[]> {
    return this.repository.listMine(scope);
  }
}
