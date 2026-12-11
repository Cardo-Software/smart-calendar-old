import type { Observable } from 'rxjs';

/** Roles que reconoce el backend. */
export type UserRole = 'ADMIN' | 'CLIENTE';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterClientRequest {
  username: string;
  name: string;
  phone: string;
  /** Canal de las notificaciones de cita (confirmada, reagendada, cancelada). */
  email?: string;
  password: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface AuthenticatedProfile {
  id: string;
  username: string;
  role: UserRole;
  /** null para el administrador. */
  clientId: string | null;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  /** Segundos de vida restantes del token de acceso. */
  expiresIn: number;
  user: AuthenticatedProfile;
}

/**
 * Contrato HTTP de auth. Centralizado en app/api/ (regla del boilerplate
 * mobile, que en este punto gana sobre el PDF de arquitectura original).
 *
 * Sólo describe la forma de las llamadas; quien las implementa de verdad con
 * HttpClient vive en data/auth/auth.service.ts.
 */
export abstract class AuthApi {
  abstract login(request: LoginRequest): Observable<AuthSession>;
  abstract registerClient(request: RegisterClientRequest): Observable<AuthSession>;
  abstract refresh(request: RefreshRequest): Observable<AuthSession>;
}
