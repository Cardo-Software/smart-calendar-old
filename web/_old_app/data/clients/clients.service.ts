import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  ClientDetailView,
  ClientsApi,
  ClientView,
  CreateClientRequest,
  SearchClientsQuery,
} from '../../api/clients.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class ClientsService extends ClientsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/clients`;

  search(query: SearchClientsQuery): Observable<ClientView[]> {
    let params = new HttpParams();

    if (query.search) {
      params = params.set('search', query.search);
    }
    if (query.limit) {
      params = params.set('limit', query.limit);
    }

    return this.http.get<ClientView[]>(this.baseUrl, { params });
  }

  getById(clientId: string): Observable<ClientDetailView> {
    return this.http.get<ClientDetailView>(`${this.baseUrl}/${clientId}`);
  }

  create(request: CreateClientRequest): Observable<ClientView> {
    return this.http.post<ClientView>(this.baseUrl, request);
  }
}
