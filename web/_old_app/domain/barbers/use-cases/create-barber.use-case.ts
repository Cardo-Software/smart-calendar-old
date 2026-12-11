import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { BarberView, CreateBarberRequest } from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class CreateBarberUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(request: CreateBarberRequest): Observable<BarberView> {
    return this.repository.create(request);
  }
}
