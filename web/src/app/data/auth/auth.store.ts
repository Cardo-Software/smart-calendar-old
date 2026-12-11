import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap } from 'rxjs';

import type { AuthSession, SessionBusiness, SessionUser } from '../../core/domain/auth/auth.models';
import { verticalPreset } from '../../core/domain/business/vertical.presets';
import { AuthService } from './auth.service';
import { readSession, writeSession } from './session-storage';

/**
 * Sesión global en signals. Se restaura desde sessionStorage al arrancar y
 * se persiste en cada cambio. El refresco es single-flight: varias
 * peticiones con 401 simultáneo comparten una sola rotación de tokens.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(AuthService);

  private readonly stored = readSession();
  private readonly _accessToken = signal<string | null>(this.stored?.accessToken ?? null);
  private readonly _refreshToken = signal<string | null>(this.stored?.refreshToken ?? null);
  private readonly _user = signal<SessionUser | null>(this.stored?.user ?? null);
  private readonly _business = signal<SessionBusiness | null>(this.stored?.business ?? null);

  private refreshInFlight$: Observable<AuthSession> | null = null;

  readonly accessToken = this._accessToken.asReadonly();
  readonly refreshToken = this._refreshToken.asReadonly();
  readonly user = this._user.asReadonly();
  readonly business = this._business.asReadonly();

  readonly isAuthenticated = computed(() => this._accessToken() !== null && this._user() !== null);
  readonly isStaff = computed(() => this._user()?.kind === 'ACCOUNT');
  readonly isOwner = computed(() => this._user()?.role === 'OWNER');
  readonly isClient = computed(() => this._user()?.kind === 'CLIENT');

  /** Preset de vertical del negocio de la sesión (vocabulario, features). */
  readonly vertical = computed(() => {
    const business = this._business();

    return business ? verticalPreset(business.type) : null;
  });

  /** Ruta de inicio según quién está dentro. */
  readonly homeUrl = computed(() => {
    const user = this._user();
    const business = this._business();

    if (!user || !business) {
      return '/';
    }

    return user.kind === 'ACCOUNT' ? '/admin' : `/n/${business.slug}/mis-reservas`;
  });

  setSession(session: AuthSession): void {
    this._accessToken.set(session.accessToken);
    this._refreshToken.set(session.refreshToken);
    this._user.set(session.user);
    this._business.set(session.business);
    writeSession({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: session.user,
      business: session.business,
    });
  }

  /** Actualiza el nombre/correo mostrados tras editar el perfil, o que ya hay contraseña. */
  patchUser(patch: Partial<Pick<SessionUser, 'name' | 'email' | 'hasPassword'>>): void {
    const user = this._user();

    if (!user) {
      return;
    }

    this._user.set({ ...user, ...patch });
    writeSession({
      accessToken: this._accessToken() ?? '',
      refreshToken: this._refreshToken() ?? '',
      user: { ...user, ...patch },
      business: this._business() as SessionBusiness,
    });
  }

  /** Actualiza los datos del negocio mostrados en el shell. */
  patchBusiness(patch: Partial<SessionBusiness>): void {
    const business = this._business();

    if (!business) {
      return;
    }

    this._business.set({ ...business, ...patch });
    writeSession({
      accessToken: this._accessToken() ?? '',
      refreshToken: this._refreshToken() ?? '',
      user: this._user() as SessionUser,
      business: { ...business, ...patch },
    });
  }

  /**
   * Cerrar sesión: revoca la sesión en el servidor para que su token de
   * refresco deje de servir, y la borra aquí sin esperar la respuesta. Si
   * el servidor no contesta, el token caduca solo.
   */
  logout(): void {
    const token = this._refreshToken();

    if (token) {
      this.api.logout(token).subscribe({ error: () => undefined });
    }

    this.clear();
  }

  clear(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._user.set(null);
    this._business.set(null);
    writeSession(null);
  }

  /** Dónde volver a entrar si la sesión caduca: el login del negocio para clientes. */
  loginUrlForCurrentSession(): string {
    const user = this._user();
    const business = this._business();

    return user?.kind === 'CLIENT' && business ? `/n/${business.slug}/login` : '/login';
  }

  /** Rotación de tokens compartida entre llamadas concurrentes. */
  refresh(): Observable<AuthSession> {
    const token = this._refreshToken();

    if (!token) {
      throw new Error('No hay refresh token.');
    }

    this.refreshInFlight$ ??= this.api.refresh(token).pipe(
      tap((session) => this.setSession(session)),
      finalize(() => {
        this.refreshInFlight$ = null;
      }),
      shareReplay(1),
    );

    return this.refreshInFlight$;
  }
}
