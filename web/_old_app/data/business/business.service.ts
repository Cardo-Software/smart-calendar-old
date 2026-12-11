import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  BusinessApi,
  BusinessProfileView,
  UpdateBusinessProfileRequest,
} from '../../api/business.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class BusinessService extends BusinessApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/business/profile`;

  getProfile(): Observable<BusinessProfileView> {
    return this.http.get<BusinessProfileView>(this.baseUrl);
  }

  updateProfile(
    request: UpdateBusinessProfileRequest,
  ): Observable<BusinessProfileView> {
    return this.http.patch<BusinessProfileView>(this.baseUrl, request);
  }
}
