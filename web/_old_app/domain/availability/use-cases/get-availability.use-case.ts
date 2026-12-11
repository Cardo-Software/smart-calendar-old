import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { AvailabilityView } from '../../../api/availability.api';
import { AvailabilityRepository } from '../availability.repository';

@Injectable({ providedIn: 'root' })
export class GetAvailabilityUseCase {
  private readonly repository = inject(AvailabilityRepository);

  execute(barberId: string, date: string, serviceId: string): Observable<AvailabilityView> {
    return this.repository.get(barberId, date, serviceId);
  }
}
