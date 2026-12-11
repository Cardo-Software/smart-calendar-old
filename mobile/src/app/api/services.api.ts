import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  CreateServiceRequest,
  Service,
  UpdateServiceRequest,
} from './services.types';

/** El catálogo del negocio de quien ha entrado. */
@Injectable({ providedIn: 'root' })
export class ServicesApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/services`;

  list(): Observable<Service[]> {
    return this.http.get<Service[]>(this.baseUrl);
  }

  create(request: CreateServiceRequest): Observable<Service> {
    return this.http.post<Service>(this.baseUrl, request);
  }

  update(
    serviceId: string,
    request: UpdateServiceRequest,
  ): Observable<Service> {
    return this.http.patch<Service>(`${this.baseUrl}/${serviceId}`, request);
  }

  /** Baja lógica: el backend nunca borra un servicio con reservas detrás. */
  archive(serviceId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${serviceId}`);
  }
}
