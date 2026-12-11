import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  CreateServiceRequest,
  ServicesApi,
  ServiceView,
  UpdateServiceRequest,
} from '../../api/services.api';
import { ServicesRepository } from './services.repository';

@Injectable({ providedIn: 'root' })
export class ServicesRepositoryImpl extends ServicesRepository {
  private readonly api = inject(ServicesApi);

  listByBarber(barberId: string): Observable<ServiceView[]> {
    return this.api.listByBarber(barberId);
  }

  create(barberId: string, request: CreateServiceRequest): Observable<ServiceView> {
    return this.api.create(barberId, request);
  }

  update(serviceId: string, request: UpdateServiceRequest): Observable<ServiceView> {
    return this.api.update(serviceId, request);
  }

  archive(serviceId: string): Observable<void> {
    return this.api.archive(serviceId);
  }
}
