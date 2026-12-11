import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Analytics } from './analytics.types';

/** Cómo le fue al negocio en un período, frente al anterior. */
@Injectable({ providedIn: 'root' })
export class AnalyticsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/analytics`;

  /** [from, to] inclusivo, en YYYY-MM-DD. */
  get(from: string, to: string): Observable<Analytics> {
    const params = new HttpParams().set('from', from).set('to', to);

    return this.http.get<Analytics>(this.baseUrl, { params });
  }
}
