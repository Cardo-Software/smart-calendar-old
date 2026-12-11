import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { BarberView } from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class ListBarbersUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(): Observable<BarberView[]> {
    return this.repository.list();
  }
}
