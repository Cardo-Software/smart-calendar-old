import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ServiceView } from '../../../api/services.api';
import { ServicesRepository } from '../services.repository';

@Injectable({ providedIn: 'root' })
export class ListServicesUseCase {
  private readonly repository = inject(ServicesRepository);

  execute(barberId: string): Observable<ServiceView[]> {
    return this.repository.listByBarber(barberId);
  }
}
