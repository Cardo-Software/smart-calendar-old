import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import type {
  AuthSession,
  ChangePasswordRequest,
  LoginAccountRequest,
  LoginRequest,
  RefreshRequest,
  RegisterClientRequest,
  RegisterClientResult,
  RequestCodeRequest,
  SignupBusinessRequest,
  SignupBusinessResult,
  VerifyCodeRequest,
} from './auth.types';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  /** Refrescar y cerrar valen igual en cualquier negocio: el token ya dice cuál. */
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  /**
   * Alta y entrada de un cliente cuelgan del negocio: el backend saca el
   * tenant de la URL y nunca del cuerpo, para que no se pueda pedir una cosa
   * de un local firmando como otro.
   */
  private publicUrl(slug: string): string {
    return `${environment.apiUrl}/public/${slug}/auth`;
  }

  /** Da de alta un negocio. No abre sesión: manda un código al correo del dueño. */
  signupBusiness(
    request: SignupBusinessRequest,
  ): Observable<SignupBusinessResult> {
    return this.http.post<SignupBusinessResult>(
      `${this.baseUrl}/signup-business`,
      request,
    );
  }

  /**
   * El código para entrar al panel. Responde igual exista la cuenta o no; uno
   * por minuto y cuenta.
   */
  requestAccountCode(request: RequestCodeRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/otp/request`, request);
  }

  /** Los 6 dígitos del correo: confirman el correo y abren la sesión del dueño. */
  verifyAccountCode(request: VerifyCodeRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.baseUrl}/otp/verify`, request);
  }

  /**
   * La entrada del mostrador con contraseña. No cuelga del negocio: el correo
   * de una cuenta es único en toda la plataforma y el backend deduce de él en
   * qué local entra.
   */
  loginAccount(request: LoginAccountRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.baseUrl}/login`, request);
  }

  /** Poner o cambiar la contraseña opcional del dueño. */
  changeAccountPassword(request: ChangePasswordRequest): Observable<void> {
    return this.http.put<void>(
      `${environment.apiUrl}/account/password`,
      request,
    );
  }

  /** Revoca la sesión del token de refresco: deja de servir para renovar. */
  logout(request: RefreshRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/logout`, request);
  }

  refresh(request: RefreshRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.baseUrl}/refresh`, request);
  }

  /** Registro del cliente. No abre sesión: manda un código a su correo. */
  registerClient(
    slug: string,
    request: RegisterClientRequest,
  ): Observable<RegisterClientResult> {
    return this.http.post<RegisterClientResult>(
      `${this.publicUrl(slug)}/register`,
      request,
    );
  }

  /** El código para que un cliente entre en el negocio de `slug`. */
  requestClientCode(slug: string, request: RequestCodeRequest): Observable<void> {
    return this.http.post<void>(`${this.publicUrl(slug)}/otp/request`, request);
  }

  verifyClientCode(
    slug: string,
    request: VerifyCodeRequest,
  ): Observable<AuthSession> {
    return this.http.post<AuthSession>(
      `${this.publicUrl(slug)}/otp/verify`,
      request,
    );
  }

  /** Entrar con contraseña, para el cliente que se puso una. */
  login(slug: string, request: LoginRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.publicUrl(slug)}/login`, request);
  }
}
