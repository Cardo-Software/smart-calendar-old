import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  EmailChangeRequestResult,
  EmailChangeResult,
} from '../../core/domain/account/account.models';
import type {
  AuthSession,
  ChangePasswordPayload,
  LoginAccountPayload,
  LoginClientPayload,
  RegisterClientPayload,
  RegisterClientResult,
  SignupBusinessPayload,
  SignupBusinessResult,
} from '../../core/domain/auth/auth.models';
import { localErrorContext } from '../../core/infrastructure/http-context.tokens';

/** Único acceso HTTP a autenticación. Errores en modo local: el formulario los pinta. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /** POST /auth/signup-business — onboarding; no abre sesión, manda un código al correo. */
  signupBusiness(payload: SignupBusinessPayload): Observable<SignupBusinessResult> {
    return this.http.post<SignupBusinessResult>(`${this.base}/auth/signup-business`, payload, {
      context: localErrorContext(),
    });
  }

  /** POST /public/:slug/auth/delete-account — el enlace que borra la cuenta del cliente. */
  confirmClientDeletion(slug: string, token: string): Observable<void> {
    return this.http.post<void>(
      `${this.base}/public/${slug}/auth/delete-account`,
      { token },
      { context: localErrorContext() },
    );
  }

  /** POST /auth/delete-business — el enlace que borra el negocio entero. */
  confirmBusinessDeletion(token: string): Observable<void> {
    return this.http.post<void>(
      `${this.base}/auth/delete-business`,
      { token },
      { context: localErrorContext() },
    );
  }

  /**
   * POST /account/email-change — manda al correo nuevo el enlace que lo
   * confirma. La contraseña sólo si la cuenta tiene una.
   */
  requestEmailChange(email: string, password?: string): Observable<EmailChangeRequestResult> {
    return this.http.post<EmailChangeRequestResult>(
      `${this.base}/account/email-change`,
      { email, password },
      { context: localErrorContext() },
    );
  }

  /** PUT /account/password — poner o cambiar la contraseña opcional del dueño. */
  changeAccountPassword(payload: ChangePasswordPayload): Observable<void> {
    return this.http.put<void>(`${this.base}/account/password`, payload, {
      context: localErrorContext(),
    });
  }

  /** POST /auth/confirm-email-change — el enlace del correo nuevo: hace el cambio. */
  confirmEmailChange(token: string): Observable<EmailChangeResult> {
    return this.http.post<EmailChangeResult>(
      `${this.base}/auth/confirm-email-change`,
      { token },
      { context: localErrorContext() },
    );
  }

  /**
   * POST /auth/otp/request o /public/:slug/auth/otp/request — manda el código
   * al correo. Con `slug` es el de un cliente de ese negocio. Siempre 202.
   */
  requestCode(email: string, slug?: string): Observable<void> {
    return this.http.post<void>(
      `${this.otpBase(slug)}/request`,
      { email },
      { context: localErrorContext() },
    );
  }

  /** POST …/otp/verify — los 6 dígitos del correo: confirman el correo y abren sesión. */
  verifyCode(email: string, code: string, slug?: string): Observable<AuthSession> {
    return this.http.post<AuthSession>(
      `${this.otpBase(slug)}/verify`,
      { email, code },
      { context: localErrorContext() },
    );
  }

  private otpBase(slug?: string): string {
    return slug ? `${this.base}/public/${slug}/auth/otp` : `${this.base}/auth/otp`;
  }

  /** POST /auth/logout — revoca la sesión del token de refresco. */
  logout(refreshToken: string): Observable<void> {
    return this.http.post<void>(
      `${this.base}/auth/logout`,
      { refreshToken },
      { context: localErrorContext() },
    );
  }

  /** POST /auth/login — cuentas de negocio que se pusieron contraseña. */
  loginAccount(payload: LoginAccountPayload): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.base}/auth/login`, payload, {
      context: localErrorContext(),
    });
  }

  /** POST /public/:slug/auth/register — cliente dentro de un negocio; manda un código. */
  registerClient(slug: string, payload: RegisterClientPayload): Observable<RegisterClientResult> {
    return this.http.post<RegisterClientResult>(
      `${this.base}/public/${slug}/auth/register`,
      payload,
      { context: localErrorContext() },
    );
  }

  /** POST /public/:slug/auth/login */
  loginClient(slug: string, payload: LoginClientPayload): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${this.base}/public/${slug}/auth/login`, payload, {
      context: localErrorContext(),
    });
  }

  /** POST /auth/refresh — rota el par de tokens. */
  refresh(refreshToken: string): Observable<AuthSession> {
    return this.http.post<AuthSession>(
      `${this.base}/auth/refresh`,
      { refreshToken },
      { context: localErrorContext() },
    );
  }
}
