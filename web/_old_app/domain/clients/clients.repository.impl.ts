import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  ClientDetailView,
  ClientsApi,
  ClientView,
  CreateClientRequest,
  SearchClientsQuery,
} from '../../api/clients.api';
import { ClientsRepository } from './clients.repository';

@Injectable({ providedIn: 'root' })
export class ClientsRepositoryImpl extends ClientsRepository {
  private readonly api = inject(ClientsApi);

  search(query: SearchClientsQuery): Observable<ClientView[]> {
    return this.api.search(query);
  }

  getById(clientId: string): Observable<ClientDetailView> {
    return this.api.getById(clientId);
  }

  create(request: CreateClientRequest): Observable<ClientView> {
    return this.api.create(request);
  }
}
