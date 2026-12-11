import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { MyProfileView } from '../../../api/my-profile.api';
import { MyProfileRepository } from '../my-profile.repository';

@Injectable({ providedIn: 'root' })
export class GetMyProfileUseCase {
  private readonly repository = inject(MyProfileRepository);

  execute(): Observable<MyProfileView> {
    return this.repository.get();
  }
}
