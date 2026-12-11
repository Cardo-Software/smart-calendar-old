import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { Analytics } from '../../core/domain/analytics/analytics.models';
import { silentErrorContext } from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/analytics`;

  /** [from, to] inclusivo. `silent`: el refresco de un aviso en vivo. */
  get(from: string, to: string, silent = false): Observable<Analytics> {
    return this.http.get<Analytics>(this.base, {
      params: new HttpParams({ fromObject: { from, to } }),
      context: silent ? silentErrorContext() : undefined,
    });
  }
}
