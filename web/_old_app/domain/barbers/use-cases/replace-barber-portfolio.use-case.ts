import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  PortfolioItem,
  ReplacePortfolioRequest,
} from '../../../api/barbers.api';
import { BarbersRepository } from '../barbers.repository';

@Injectable({ providedIn: 'root' })
export class ReplaceBarberPortfolioUseCase {
  private readonly repository = inject(BarbersRepository);

  execute(
    barberId: string,
    request: ReplacePortfolioRequest,
  ): Observable<PortfolioItem[]> {
    return this.repository.replacePortfolio(barberId, request);
  }
}
