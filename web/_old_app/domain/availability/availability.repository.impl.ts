import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AvailabilityApi, AvailabilityView } from '../../api/availability.api';
import { AvailabilityRepository } from './availability.repository';

@Injectable({ providedIn: 'root' })
export class AvailabilityRepositoryImpl extends AvailabilityRepository {
  private readonly api = inject(AvailabilityApi);

  get(barberId: string, date: string, serviceId: string): Observable<AvailabilityView> {
    return this.api.get(barberId, date, serviceId);
  }
}
