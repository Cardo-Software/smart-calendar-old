import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { TableZone, TableZonePayload } from '../../core/domain/resources/table-zones.models';
import { localErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class TableZonesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/table-zones`;

  /** GET /table-zones — por nombre, con su horario y cuántas mesas tiene. */
  list(): Observable<TableZone[]> {
    return this.http.get<TableZone[]>(this.base);
  }

  create(payload: TableZonePayload): Observable<TableZone> {
    return this.http.post<TableZone>(this.base, payload, { context: localErrorContext() });
  }

  /** Cambiar el horario se copia al momento a las mesas de la zona. */
  update(zoneId: string, payload: Partial<TableZonePayload>): Observable<TableZone> {
    return this.http.patch<TableZone>(`${this.base}/${zoneId}`, payload, {
      context: localErrorContext(),
    });
  }

  /** Sus mesas se quedan, sin zona y con el horario del restaurante. */
  remove(zoneId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${zoneId}`, { context: localErrorContext() });
  }
}
