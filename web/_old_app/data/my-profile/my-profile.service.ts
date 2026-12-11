import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  MyProfileApi,
  MyProfileView,
  UpdateMyProfileRequest,
} from '../../api/my-profile.api';
import { API_BASE_URL } from '../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class MyProfileService extends MyProfileApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/me/profile`;

  get(): Observable<MyProfileView> {
    return this.http.get<MyProfileView>(this.baseUrl);
  }

  update(request: UpdateMyProfileRequest): Observable<MyProfileView> {
    return this.http.patch<MyProfileView>(this.baseUrl, request);
  }
}
