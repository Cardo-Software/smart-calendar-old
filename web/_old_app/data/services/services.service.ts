import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  CreateServiceRequest,
  ServicesApi,
  ServiceView,
  UpdateServiceRequest,
} from '../../api/services.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class ServicesService extends ServicesApi {
  private readonly http = inject(HttpClient);

  listByBarber(barberId: string): Observable<ServiceView[]> {
    return this.http.get<ServiceView[]>(
      `${API_BASE_URL}/barbers/${barberId}/services`,
    );
  }

  create(barberId: string, request: CreateServiceRequest): Observable<ServiceView> {
    return this.http.post<ServiceView>(
      `${API_BASE_URL}/barbers/${barberId}/services`,
      request,
    );
  }

  update(serviceId: string, request: UpdateServiceRequest): Observable<ServiceView> {
    return this.http.patch<ServiceView>(
      `${API_BASE_URL}/services/${serviceId}`,
      request,
    );
  }

  archive(serviceId: string): Observable<void> {
    return this.http.delete<void>(`${API_BASE_URL}/services/${serviceId}`);
  }
}
