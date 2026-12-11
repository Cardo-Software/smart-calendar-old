import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  DeletionRequest,
  DeletionRequestResult,
} from './account-deletion.types';
import type {
  BusinessProfile,
  OpeningHours,
  ReplaceOpeningHoursRequest,
  UpdateBusinessProfileRequest,
} from './business.types';

/**
 * El negocio de quien ha entrado. No lleva `:id` en la ruta: el backend lo
 * saca del token, así que una cuenta no puede leer ni tocar otro local.
 */
@Injectable({ providedIn: 'root' })
export class BusinessApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/business`;

  get(): Observable<BusinessProfile> {
    return this.http.get<BusinessProfile>(this.baseUrl);
  }

  /** Sólo el dueño; el personal lee la ficha pero no la cambia. */
  update(request: UpdateBusinessProfileRequest): Observable<BusinessProfile> {
    return this.http.patch<BusinessProfile>(this.baseUrl, request);
  }

  /** El horario del restaurante, el que siguen las mesas sin zona con horario propio. */
  openingHours(): Observable<OpeningHours> {
    return this.http.get<OpeningHours>(`${this.baseUrl}/opening-hours`);
  }

  /** Sólo el dueño. Se copia a las mesas que lo siguen. */
  replaceOpeningHours(
    request: ReplaceOpeningHoursRequest,
  ): Observable<OpeningHours> {
    return this.http.put<OpeningHours>(
      `${this.baseUrl}/opening-hours`,
      request,
    );
  }

  /** Sólo el dueño. Manda a su correo el enlace que borra el negocio. */
  requestDeletion(request: DeletionRequest): Observable<DeletionRequestResult> {
    return this.http.post<DeletionRequestResult>(
      `${this.baseUrl}/delete-request`,
      request,
    );
  }
}
