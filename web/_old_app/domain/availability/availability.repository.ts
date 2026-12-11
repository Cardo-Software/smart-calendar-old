import type { Observable } from 'rxjs';

import type { AvailabilityView } from '../../api/availability.api';

export abstract class AvailabilityRepository {
  abstract get(
    barberId: string,
    date: string,
    serviceId: string,
  ): Observable<AvailabilityView>;
}
