import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  AuthApi,
  AuthSession,
  LoginRequest,
  RefreshRequest,
  RegisterClientRequest,
} from '../../api/auth.api';
import { API_BASE_URL } from '../../core/config/api.config';

/**
 * Única implementación de AuthApi. El HttpClient no se usa en ningún otro
 * sitio del feature de auth: todo pasa por aquí.
 */
@Injectable({ providedIn: 'root' })
export class AuthService extends AuthApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/auth`;

  login(request: LoginRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.baseUrl}/login`, request);
  }

  registerClient(request: RegisterClientRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.baseUrl}/register`, request);
  }

  refresh(request: RefreshRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.baseUrl}/refresh`, request);
  }
}
