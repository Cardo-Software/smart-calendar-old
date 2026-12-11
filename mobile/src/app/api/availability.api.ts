import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Availability, AvailabilityQuery } from './availability.types';

/**
 * Las horas libres de un recurso. Cuelga del escaparate y no del panel: el
 * backend sólo la publica ahí, y así la misma llamada sirve al visitante que
 * está eligiendo y al mostrador que agenda por teléfono.
 */
@Injectable({ providedIn: 'root' })
export class AvailabilityApi {
  private readonly http = inject(HttpClient);

  get(
    slug: string,
    resourceId: string,
    query: AvailabilityQuery,
  ): Observable<Availability> {
    let params = new HttpParams()
      .set('date', query.date)
      .set('serviceId', query.serviceId);

    if (query.partySize !== undefined) {
      params = params.set('partySize', query.partySize);
    }

    return this.http.get<Availability>(
      `${environment.apiUrl}/public/${slug}/resources/${resourceId}/availability`,
      { params },
    );
  }
}
