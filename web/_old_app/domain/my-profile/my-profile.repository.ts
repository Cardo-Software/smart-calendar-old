import type { Observable } from 'rxjs';

import type { MyProfileView, UpdateMyProfileRequest } from '../../api/my-profile.api';

export abstract class MyProfileRepository {
  abstract get(): Observable<MyProfileView>;
  abstract update(request: UpdateMyProfileRequest): Observable<MyProfileView>;
}
