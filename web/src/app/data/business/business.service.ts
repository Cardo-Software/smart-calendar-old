import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { DeletionRequestResult } from '../../core/domain/account/account.models';
import type { Business, UpdateBusinessPayload } from '../../core/domain/business/business.models';
import type { OpeningHours, OpeningHoursPayload } from '../../core/domain/business/opening-hours';
import { localErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class BusinessService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/business`;

  /** GET /business — el negocio de la sesión. */
  get(): Observable<Business> {
    return this.http.get<Business>(this.base);
  }

  /** PATCH /business */
  update(payload: UpdateBusinessPayload): Observable<Business> {
    return this.http.patch<Business>(this.base, payload, { context: localErrorContext() });
  }

  /** GET /business/opening-hours — el horario del restaurante. */
  openingHours(): Observable<OpeningHours> {
    return this.http.get<OpeningHours>(`${this.base}/opening-hours`);
  }

  /** PUT /business/opening-hours — se escribe en todas las mesas a la vez. */
  replaceOpeningHours(payload: OpeningHoursPayload): Observable<OpeningHours> {
    return this.http.put<OpeningHours>(`${this.base}/opening-hours`, payload, {
      context: localErrorContext(),
    });
  }

  /** POST /business/delete-request — manda al dueño el enlace que borra el negocio. */
  requestDeletion(password?: string): Observable<DeletionRequestResult> {
    return this.http.post<DeletionRequestResult>(
      `${this.base}/delete-request`,
      { password },
      { context: localErrorContext() },
    );
  }
}
