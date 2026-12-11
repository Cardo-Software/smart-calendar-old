import { Injectable, inject } from '@angular/core';

import { AuthRepository } from '../auth.repository';

@Injectable({ providedIn: 'root' })
export class LogoutUseCase {
  private readonly repository = inject(AuthRepository);

  execute(): void {
    this.repository.logout();
  }
}
