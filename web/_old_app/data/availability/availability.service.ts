import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { AvailabilityApi, AvailabilityView } from '../../api/availability.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class AvailabilityService extends AvailabilityApi {
  private readonly http = inject(HttpClient);

  get(barberId: string, date: string, serviceId: string): Observable<AvailabilityView> {
    const params = new HttpParams().set('date', date).set('serviceId', serviceId);

    return this.http.get<AvailabilityView>(
      `${API_BASE_URL}/barbers/${barberId}/availability`,
      { params },
    );
  }
}
