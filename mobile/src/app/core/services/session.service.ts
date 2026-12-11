import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { AuthApi } from '../../api/auth.api';
import type {
  AuthSession,
  AuthenticatedProfile,
  LoginAccountRequest,
  LoginRequest,
  RegisterClientRequest,
  RegisterClientResult,
  SessionBusiness,
  SignupBusinessRequest,
  SignupBusinessResult,
} from '../../api/auth.types';
import { StorageService } from './storage.service';

const ACCESS_TOKEN_KEY = 'sc.accessToken';
const REFRESH_TOKEN_KEY = 'sc.refreshToken';
const USER_KEY = 'sc.user';
const BUSINESS_KEY = 'sc.business';

/**
 * Sesión del usuario: quién es, en qué negocio y con qué tokens habla con el
 * backend.
 *
 * Es el único sitio que escribe los tokens, y la única fuente de verdad sobre
 * si hay sesión. Los guards preguntan aquí, no al almacenamiento.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly authApi = inject(AuthApi);
  private readonly storage = inject(StorageService);

  private readonly userSignal = signal<AuthenticatedProfile | null>(
    this.readStored<AuthenticatedProfile>(USER_KEY),
  );

  private readonly businessSignal = signal<SessionBusiness | null>(
    this.readStored<SessionBusiness>(BUSINESS_KEY),
  );

  readonly user = this.userSignal.asReadonly();

  /** El negocio de la sesión. La entrada lo trae; no hace falta pedirlo aparte. */
  readonly business = this.businessSignal.asReadonly();

  readonly isAuthenticated = computed(() => this.userSignal() !== null);

  /**
   * Quién entró por el lado del mostrador. Lo decide el `kind`, no el papel:
   * un OWNER y un STAFF ven el mismo panel, y lo que los separa de un cliente
   * no es el rango sino que son cuentas del negocio y no fichas de cliente.
   */
  readonly isBusiness = computed(() => this.userSignal()?.kind === 'ACCOUNT');

  /**
   * El dueño. Manda sobre lo que el personal sólo mira: la ficha del negocio
   * y el alta o baja de recursos y servicios. Lo dice el backend con un 403;
   * esto es para no enseñar botones que van a rebotar.
   */
  readonly isOwner = computed(() => this.userSignal()?.role === 'OWNER');

  constructor() {
    // Un cliente vive en `/n/<slug>`. Si lo guardado no trae el slug de su
    // negocio —otra versión de la app—, la portada lo manda a `/n//tabs`, que
    // devuelve a la portada, y la app se queda en blanco dando vueltas. Esa
    // sesión se descarta y se vuelve a entrar.
    const user = this.userSignal();

    if (user && user.kind !== 'ACCOUNT' && !this.businessSignal()?.slug) {
      this.logout();
    }
  }

  /**
   * Dónde empieza la app para quien ha entrado. Las dos mitades no comparten
   * ni una pantalla —una cuenta del negocio no tiene ficha de cliente, y /me
   * le responde 403— así que el tipo de cuenta decide el destino, y lo decide
   * aquí para que guards y pantallas no repitan cada uno su propio criterio.
   * Un cliente vive dentro de la página de su negocio, como en la web.
   */
  readonly homeUrl = computed(() => {
    if (!this.isAuthenticated()) {
      return '/';
    }

    return this.isBusiness()
      ? '/admin'
      : `/n/${this.businessSignal()?.slug ?? ''}/tabs`;
  });

  /**
   * Dónde volver a entrar si la sesión caduca: el cliente, al login de su
   * negocio; la cuenta, al del panel. Se pregunta antes de cerrar la sesión,
   * que después ya no se sabe quién era.
   */
  readonly loginUrl = computed(() => {
    const business = this.businessSignal();

    return this.isAuthenticated() && !this.isBusiness() && business
      ? `/n/${business.slug}/login`
      : '/login';
  });

  /**
   * Alta del negocio. No abre sesión: el dueño entra con el código que le
   * llega al correo (`verifyCode`).
   */
  signupBusiness(
    request: SignupBusinessRequest,
  ): Observable<SignupBusinessResult> {
    return this.authApi.signupBusiness(request);
  }

  /**
   * Manda el código al correo. Con `slug` es el de un cliente de ese
   * negocio; sin él, el de una cuenta del panel.
   */
  requestCode(email: string, slug?: string): Observable<void> {
    return slug
      ? this.authApi.requestClientCode(slug, { email })
      : this.authApi.requestAccountCode({ email });
  }

  /** Los 6 dígitos del correo: abren la sesión (y confirman el correo). */
  verifyCode(
    email: string,
    code: string,
    slug?: string,
  ): Observable<AuthenticatedProfile> {
    const request = { email, code };
    const call = slug
      ? this.authApi.verifyClientCode(slug, request)
      : this.authApi.verifyAccountCode(request);

    return call.pipe(
      tap((session) => this.store(session)),
      map((session) => session.user),
    );
  }

  /** Tras poner o cambiar la contraseña desde dentro. */
  markHasPassword(): void {
    const user = this.userSignal();

    if (!user || user.hasPassword) {
      return;
    }

    const next = { ...user, hasPassword: true };
    this.storage.set(USER_KEY, JSON.stringify(next));
    this.userSignal.set(next);
  }

  /** La entrada con contraseña de un cliente, en el negocio de `slug`. */
  login(slug: string, request: LoginRequest): Observable<AuthenticatedProfile> {
    return this.authApi.login(slug, request).pipe(
      tap((session) => this.store(session)),
      map((session) => session.user),
    );
  }

  /** La entrada con contraseña del mostrador, por su propia ruta. */
  loginAccount(request: LoginAccountRequest): Observable<AuthenticatedProfile> {
    return this.authApi.loginAccount(request).pipe(
      tap((session) => this.store(session)),
      map((session) => session.user),
    );
  }

  /** Registro del cliente. No abre sesión: llega un código a su correo. */
  registerClient(
    slug: string,
    request: RegisterClientRequest,
  ): Observable<RegisterClientResult> {
    return this.authApi.registerClient(slug, request);
  }

  /** Devuelve el nuevo token de acceso; quien la llama reintenta con él. */
  refresh(): Observable<string> {
    const refreshToken = this.getRefreshToken();

    if (!refreshToken) {
      throw new Error('No hay refresh token que usar.');
    }

    return this.authApi.refresh({ refreshToken }).pipe(
      tap((session) => this.store(session)),
      map((session) => session.accessToken),
    );
  }

  /**
   * Cierra la sesión aquí y la revoca en el servidor, para que su token de
   * refresco deje de servir aunque alguien lo haya copiado. No espera la
   * respuesta: si no llega, el token caduca solo.
   */
  logout(): void {
    const refreshToken = this.getRefreshToken();

    if (refreshToken) {
      this.authApi
        .logout({ refreshToken })
        .subscribe({ error: () => undefined });
    }

    this.storage.remove(ACCESS_TOKEN_KEY);
    this.storage.remove(REFRESH_TOKEN_KEY);
    this.storage.remove(USER_KEY);
    this.storage.remove(BUSINESS_KEY);
    this.userSignal.set(null);
    this.businessSignal.set(null);
  }

  getAccessToken(): string | null {
    return this.storage.get(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return this.storage.get(REFRESH_TOKEN_KEY);
  }

  private store(session: AuthSession): void {
    this.storage.set(ACCESS_TOKEN_KEY, session.accessToken);
    this.storage.set(REFRESH_TOKEN_KEY, session.refreshToken);
    this.storage.set(USER_KEY, JSON.stringify(session.user));
    this.storage.set(BUSINESS_KEY, JSON.stringify(session.business));
    this.userSignal.set(session.user);
    this.businessSignal.set(session.business);
  }

  /**
   * Lo guardado se lee una sola vez, al construir el servicio: así la app
   * arranca sabiendo ya si hay sesión y el guard no parpadea hacia login.
   * Si no es el JSON esperado, se descarta como si no hubiera.
   */
  private readStored<T>(key: string): T | null {
    const raw = this.storage.get(key);

    if (!raw || !this.storage.get(ACCESS_TOKEN_KEY)) {
      return null;
    }

    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
}
