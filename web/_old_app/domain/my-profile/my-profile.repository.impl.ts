import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  MyProfileApi,
  MyProfileView,
  UpdateMyProfileRequest,
} from '../../api/my-profile.api';
import { MyProfileRepository } from './my-profile.repository';

@Injectable({ providedIn: 'root' })
export class MyProfileRepositoryImpl extends MyProfileRepository {
  private readonly api = inject(MyProfileApi);

  get(): Observable<MyProfileView> {
    return this.api.get();
  }

  update(request: UpdateMyProfileRequest): Observable<MyProfileView> {
    return this.api.update(request);
  }
}
