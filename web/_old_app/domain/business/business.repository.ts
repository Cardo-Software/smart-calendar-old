import type { Observable } from 'rxjs';

import type {
  BusinessProfileView,
  UpdateBusinessProfileRequest,
} from '../../api/business.api';

export abstract class BusinessRepository {
  abstract getProfile(): Observable<BusinessProfileView>;
  abstract updateProfile(
    request: UpdateBusinessProfileRequest,
  ): Observable<BusinessProfileView>;
}
