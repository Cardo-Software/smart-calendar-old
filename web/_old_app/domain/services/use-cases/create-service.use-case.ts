import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { CreateServiceRequest, ServiceView } from '../../../api/services.api';
import { ServicesRepository } from '../services.repository';

@Injectable({ providedIn: 'root' })
export class CreateServiceUseCase {
  private readonly repository = inject(ServicesRepository);

  execute(barberId: string, request: CreateServiceRequest): Observable<ServiceView> {
    return this.repository.create(barberId, request);
  }
}
