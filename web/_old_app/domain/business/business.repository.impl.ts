import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  BusinessApi,
  BusinessProfileView,
  UpdateBusinessProfileRequest,
} from '../../api/business.api';
import { BusinessRepository } from './business.repository';

@Injectable({ providedIn: 'root' })
export class BusinessRepositoryImpl extends BusinessRepository {
  private readonly api = inject(BusinessApi);

  getProfile(): Observable<BusinessProfileView> {
    return this.api.getProfile();
  }

  updateProfile(
    request: UpdateBusinessProfileRequest,
  ): Observable<BusinessProfileView> {
    return this.api.updateProfile(request);
  }
}
