import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  MyProfileView,
  UpdateMyProfileRequest,
} from '../../../api/my-profile.api';
import { MyProfileRepository } from '../my-profile.repository';

@Injectable({ providedIn: 'root' })
export class UpdateMyProfileUseCase {
  private readonly repository = inject(MyProfileRepository);

  execute(request: UpdateMyProfileRequest): Observable<MyProfileView> {
    return this.repository.update(request);
  }
}
