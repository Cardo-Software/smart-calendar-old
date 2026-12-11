import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { BarberView, UpdateBarberRequest } from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class UpdateBarberUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(barberId: string, request: UpdateBarberRequest): Observable<BarberView> {
    return this.repository.update(barberId, request);
  }
}
