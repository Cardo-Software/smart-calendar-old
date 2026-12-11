import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { clean, toPage, type Page, type ServerResponse } from '../../common/envelope';
import type {
  Client,
  ClientDetail,
  ClientListFilters,
} from '../../core/domain/clients/clients.models';
import type { LoyaltyCard } from '../../core/domain/loyalty/loyalty.models';
import {
  rawResponseContext,
  silentErrorContext,
} from '../../core/infrastructure/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class ClientsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/clients`;

  /** GET /clients?search&limit&offset — la única lista que necesita el envelope. */
  list(filters: ClientListFilters): Observable<Page<Client>> {
    return this.http
      .get<ServerResponse<Client[]>>(this.base, {
        params: new HttpParams({ fromObject: clean(filters) }),
        context: rawResponseContext(),
      })
      .pipe(map(toPage));
  }

  get(clientId: string): Observable<ClientDetail> {
    return this.http.get<ClientDetail>(`${this.base}/${clientId}`);
  }

  /** GET /clients/:id/loyalty — sus tarjetas de sellos. */
  loyalty(clientId: string): Observable<LoyaltyCard[]> {
    return this.http.get<LoyaltyCard[]>(`${this.base}/${clientId}/loyalty`, {
      context: silentErrorContext(),
    });
  }
}
