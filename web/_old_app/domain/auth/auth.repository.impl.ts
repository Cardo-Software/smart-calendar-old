import { Injectable, computed, inject, signal } from '@angular/core';
import { map, tap, type Observable } from 'rxjs';

import { AuthApi } from '../../api/auth.api';
import type {
  AuthenticatedProfile,
  LoginRequest,
  RegisterClientRequest,
} from '../../api/auth.api';
import { SessionStorageService } from '../../core/storage/session-storage.service';
import { AuthRepository } from './auth.repository';

@Injectable({ providedIn: 'root' })
export class AuthRepositoryImpl extends AuthRepository {
  private readonly api = inject(AuthApi);
  private readonly storage = inject(SessionStorageService);

  // Se siembra desde sessionStorage al construirse: un refresh de página no
  // debe mandar al usuario de vuelta al login si su sesión sigue vigente.
  private readonly userSignal = signal<AuthenticatedProfile | null>(
    this.storage.getUser(),
  );

  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);

  login(request: LoginRequest): Observable<AuthenticatedProfile> {
    return this.api.login(request).pipe(
      tap((session) => this.storage.saveSession(session)),
      tap((session) => this.userSignal.set(session.user)),
      map((session) => session.user),
    );
  }

  registerClient(
    request: RegisterClientRequest,
  ): Observable<AuthenticatedProfile> {
    return this.api.registerClient(request).pipe(
      tap((session) => this.storage.saveSession(session)),
      tap((session) => this.userSignal.set(session.user)),
      map((session) => session.user),
    );
  }

  logout(): void {
    this.storage.clear();
    this.userSignal.set(null);
  }

  getAccessToken(): string | null {
    return this.storage.getAccessToken();
  }

  getRefreshToken(): string | null {
    return this.storage.getRefreshToken();
  }

  refreshSession(): Observable<string> {
    const refreshToken = this.storage.getRefreshToken();

    if (!refreshToken) {
      throw new Error('No hay refreshToken guardado.');
    }

    return this.api.refresh({ refreshToken }).pipe(
      tap((session) => this.storage.saveSession(session)),
      tap((session) => this.userSignal.set(session.user)),
      map((session) => session.accessToken),
    );
  }
}
