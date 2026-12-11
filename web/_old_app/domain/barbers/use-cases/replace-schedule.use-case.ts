import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  ReplaceScheduleRequest,
  ScheduleEntry,
} from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class ReplaceScheduleUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(
    barberId: string,
    request: ReplaceScheduleRequest,
  ): Observable<ScheduleEntry[]> {
    return this.repository.replaceSchedule(barberId, request);
  }
}
