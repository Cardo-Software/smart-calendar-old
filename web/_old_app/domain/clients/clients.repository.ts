import type { Observable } from 'rxjs';

import type {
  ClientDetailView,
  ClientView,
  CreateClientRequest,
  SearchClientsQuery,
} from '../../api/clients.api';

export abstract class ClientsRepository {
  abstract search(query: SearchClientsQuery): Observable<ClientView[]>;
  abstract getById(clientId: string): Observable<ClientDetailView>;
  abstract create(request: CreateClientRequest): Observable<ClientView>;
}
