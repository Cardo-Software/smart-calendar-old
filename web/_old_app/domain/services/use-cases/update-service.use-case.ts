import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ServiceView, UpdateServiceRequest } from '../../../api/services.api';
import { ServicesRepository } from '../services.repository';

@Injectable({ providedIn: 'root' })
export class UpdateServiceUseCase {
  private readonly repository = inject(ServicesRepository);

  execute(serviceId: string, request: UpdateServiceRequest): Observable<ServiceView> {
    return this.repository.update(serviceId, request);
  }
}
