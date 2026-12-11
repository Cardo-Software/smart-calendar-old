import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { Client, ClientDetail, ListClientsQuery } from './clients.types';

/**
 * Los clientes del negocio, sólo de lectura.
 *
 * El panel no da de alta ni borra: una ficha nace cuando alguien se registra
 * en la página pública, y así el mostrador no puede quedarse con la cuenta de
 * otro. Lo mismo vale aquí que en la web.
 */
@Injectable({ providedIn: 'root' })
export class ClientsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/clients`;

  list(query: ListClientsQuery = {}): Observable<Client[]> {
    let params = new HttpParams();

    if (query.search) {
      params = params.set('search', query.search);
    }
    if (query.limit !== undefined) {
      params = params.set('limit', query.limit);
    }
    if (query.offset !== undefined) {
      params = params.set('offset', query.offset);
    }

    return this.http.get<Client[]>(this.baseUrl, { params });
  }

  /** La ficha con todo su historial de reservas. */
  get(clientId: string): Observable<ClientDetail> {
    return this.http.get<ClientDetail>(`${this.baseUrl}/${clientId}`);
  }
}
