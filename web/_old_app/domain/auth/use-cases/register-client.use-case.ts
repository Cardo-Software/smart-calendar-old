import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  AuthenticatedProfile,
  RegisterClientRequest,
} from '../../../api/auth.api';
import { AuthRepository } from '../auth.repository';

@Injectable({ providedIn: 'root' })
export class RegisterClientUseCase {
  private readonly repository = inject(AuthRepository);

  execute(request: RegisterClientRequest): Observable<AuthenticatedProfile> {
    return this.repository.registerClient(request);
  }
}
