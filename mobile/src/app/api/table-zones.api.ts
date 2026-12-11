import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  CreateTableZoneRequest,
  TableZone,
  UpdateTableZoneRequest,
} from './table-zones.types';

/**
 * Las zonas de las mesas del restaurante. Cambiar el horario de una zona se
 * copia al momento a sus mesas; borrarla las deja sin zona.
 */
@Injectable({ providedIn: 'root' })
export class TableZonesApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/table-zones`;

  /** Por nombre, con su horario y cuántas mesas tiene. */
  list(): Observable<TableZone[]> {
    return this.http.get<TableZone[]>(this.baseUrl);
  }

  create(request: CreateTableZoneRequest): Observable<TableZone> {
    return this.http.post<TableZone>(this.baseUrl, request);
  }

  update(
    zoneId: string,
    request: UpdateTableZoneRequest,
  ): Observable<TableZone> {
    return this.http.patch<TableZone>(`${this.baseUrl}/${zoneId}`, request);
  }

  remove(zoneId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${zoneId}`);
  }
}
