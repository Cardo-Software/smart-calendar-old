import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { BusinessProfileView } from '../../../api/business.api';
import { BusinessRepository } from '../business.repository';

@Injectable({ providedIn: 'root' })
export class GetBusinessProfileUseCase {
  private readonly repository = inject(BusinessRepository);

  execute(): Observable<BusinessProfileView> {
    return this.repository.getProfile();
  }
}
