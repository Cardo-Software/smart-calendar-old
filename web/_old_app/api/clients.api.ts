import type { Observable } from 'rxjs';

import type { AppointmentView } from './appointments.api';

export interface ClientView {
  id: string;
  name: string;
  phone: string;
}

export interface ClientDetailView extends ClientView {
  history: AppointmentView[];
}

export interface CreateClientRequest {
  name: string;
  phone: string;
}

export interface SearchClientsQuery {
  search?: string;
  limit?: number;
}

export abstract class ClientsApi {
  abstract search(query: SearchClientsQuery): Observable<ClientView[]>;
  abstract getById(clientId: string): Observable<ClientDetailView>;
  abstract create(request: CreateClientRequest): Observable<ClientView>;
}
