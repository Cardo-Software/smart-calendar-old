import type { Signal } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  AuthenticatedProfile,
  LoginRequest,
  RegisterClientRequest,
} from '../../api/auth.api';

/**
 * Contrato del que dependen los casos de uso. Nunca conoce HttpClient ni
 * sessionStorage directamente: eso es responsabilidad de la implementación.
 */
export abstract class AuthRepository {
  /** Perfil actual, o null si no hay sesión. Reactivo para guards y UI. */
  abstract readonly currentUser: Signal<AuthenticatedProfile | null>;
  abstract readonly isAuthenticated: Signal<boolean>;

  abstract login(request: LoginRequest): Observable<AuthenticatedProfile>;
  abstract registerClient(
    request: RegisterClientRequest,
  ): Observable<AuthenticatedProfile>;

  /** Limpia la sesión local. No llama al backend: no hay revocación de refresh tokens. */
  abstract logout(): void;

  abstract getAccessToken(): string | null;
  abstract getRefreshToken(): string | null;

  /**
   * Usado sólo por el interceptor de refresco. Actualiza la sesión guardada
   * con el nuevo par de tokens si el backend los renueva con éxito.
   */
  abstract refreshSession(): Observable<string>;
}
