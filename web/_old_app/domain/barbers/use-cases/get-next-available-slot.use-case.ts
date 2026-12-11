import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { NextAvailableSlot } from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class GetNextAvailableSlotUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(barberId: string): Observable<NextAvailableSlot | null> {
    return this.repository.getNextAvailableSlot(barberId);
  }
}
