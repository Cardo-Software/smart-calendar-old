import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  BusinessProfileView,
  UpdateBusinessProfileRequest,
} from '../../../api/business.api';
import { BusinessRepository } from '../business.repository';

@Injectable({ providedIn: 'root' })
export class UpdateBusinessProfileUseCase {
  private readonly repository = inject(BusinessRepository);

  execute(
    request: UpdateBusinessProfileRequest,
  ): Observable<BusinessProfileView> {
    return this.repository.updateProfile(request);
  }
}
