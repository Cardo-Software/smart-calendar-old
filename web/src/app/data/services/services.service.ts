import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  CreateServicePayload,
  Service,
  UpdateServicePayload,
} from '../../core/domain/services/services.models';
import { localErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class ServicesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/services`;

  list(): Observable<Service[]> {
    return this.http.get<Service[]>(this.base);
  }

  create(payload: CreateServicePayload): Observable<Service> {
    return this.http.post<Service>(this.base, payload, { context: localErrorContext() });
  }

  update(serviceId: string, payload: UpdateServicePayload): Observable<Service> {
    return this.http.patch<Service>(`${this.base}/${serviceId}`, payload, {
      context: localErrorContext(),
    });
  }

  archive(serviceId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${serviceId}`, { context: localErrorContext() });
  }
}
