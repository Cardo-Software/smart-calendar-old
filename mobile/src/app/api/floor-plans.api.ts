import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type { FloorPlan } from './floor-plans.types';

/**
 * El plano del restaurante, del lado del dueño. En la app sólo se lee: se
 * arma y se guarda desde la web.
 */
@Injectable({ providedIn: 'root' })
export class FloorPlansApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/floor-plans`;

  /** El lienzo `main` y uno por zona, con todas sus mesas. */
  list(): Observable<FloorPlan[]> {
    return this.http.get<FloorPlan[]>(this.baseUrl);
  }
}
