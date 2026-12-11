import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ClientView, CreateClientRequest } from '../../../api/clients.api';
import { ClientsRepository } from '../clients.repository';

@Injectable({ providedIn: 'root' })
export class CreateClientUseCase {
  private readonly repository = inject(ClientsRepository);

  execute(request: CreateClientRequest): Observable<ClientView> {
    return this.repository.create(request);
  }
}
