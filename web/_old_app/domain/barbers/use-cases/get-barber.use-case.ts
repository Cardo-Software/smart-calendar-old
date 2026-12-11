import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { BarberDetailView } from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class GetBarberUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(barberId: string): Observable<BarberDetailView> {
    return this.repository.getById(barberId);
  }
}
