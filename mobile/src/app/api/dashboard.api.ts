import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { DashboardSummary } from './dashboard.types';

/** El resumen del día para quien abre el panel. */
@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/dashboard/summary`;

  /** Sin día, el de hoy en la zona del negocio. */
  get(date?: string): Observable<DashboardSummary> {
    const params = date ? new HttpParams().set('date', date) : undefined;

    return this.http.get<DashboardSummary>(this.baseUrl, { params });
  }
}
