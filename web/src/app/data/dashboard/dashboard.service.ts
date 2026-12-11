import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { clean } from '../../common/envelope';
import type { DashboardSummary } from '../../core/domain/dashboard/dashboard.models';
import { silentErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/dashboard`;

  /** `silent`: el refresco de un aviso en vivo, que si falla no avisa. */
  summary(date?: string, silent = false): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.base}/summary`, {
      params: new HttpParams({ fromObject: clean({ date }) }),
      context: silent ? silentErrorContext() : undefined,
    });
  }
}
