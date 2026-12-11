import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { ServicesRepository } from '../services.repository';

@Injectable({ providedIn: 'root' })
export class ArchiveServiceUseCase {
  private readonly repository = inject(ServicesRepository);

  execute(serviceId: string): Observable<void> {
    return this.repository.archive(serviceId);
  }
}
