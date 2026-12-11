import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type { AuthenticatedProfile, LoginRequest } from '../../../api/auth.api';
import { AuthRepository } from '../auth.repository';

@Injectable({ providedIn: 'root' })
export class LoginUseCase {
  private readonly repository = inject(AuthRepository);

  execute(request: LoginRequest): Observable<AuthenticatedProfile> {
    return this.repository.login(request);
  }
}
