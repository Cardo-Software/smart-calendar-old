import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { PortfolioItem } from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class GetBarberPortfolioUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(barberId: string): Observable<PortfolioItem[]> {
    return this.repository.getPortfolio(barberId);
  }
}
