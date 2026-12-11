import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ClientView, SearchClientsQuery } from '../../../api/clients.api';
import { ClientsRepository } from '../clients.repository';

@Injectable({ providedIn: 'root' })
export class SearchClientsUseCase {
  private readonly repository = inject(ClientsRepository);

  execute(query: SearchClientsQuery): Observable<ClientView[]> {
    return this.repository.search(query);
  }
}
