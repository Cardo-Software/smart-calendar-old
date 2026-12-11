import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ClientDetailView } from '../../../api/clients.api';
import { ClientsRepository } from '../clients.repository';

@Injectable({ providedIn: 'root' })
export class GetClientUseCase {
  private readonly repository = inject(ClientsRepository);

  execute(clientId: string): Observable<ClientDetailView> {
    return this.repository.getById(clientId);
  }
}
