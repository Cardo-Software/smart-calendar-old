import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  shareReplay,
  switchMap,
  throwError,
} from 'rxjs';

import { isAuthFreeRequest } from '../services/auth-free-paths';
import { SessionService } from '../services/session.service';

/**
 * Refresco compartido entre peticiones simultáneas.
 *
 * Una pantalla que lanza tres llamadas a la vez daría tres 401 a la vez; con
 * esto sólo se refresca una vez y las tres esperan el mismo resultado. Vive
 * a nivel de módulo porque el interceptor se reevalúa en cada petición y este
 * estado tiene que sobrevivir entre ellas.
 */
let refreshInFlight$: Observable<string> | null = null;

function refreshOnce(session: SessionService): Observable<string> {
  refreshInFlight$ ??= session.refresh().pipe(
    finalize(() => {
      refreshInFlight$ = null;
    }),
    shareReplay(1),
  );

  return refreshInFlight$;
}

/**
 * Ante un 401 fuera de las rutas públicas, refresca una vez y reintenta. Si
 * el refresco también falla, cierra la sesión y manda a la pantalla de entrar.
 */
export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      const isSessionExpired =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isAuthFreeRequest(req.url);

      if (!isSessionExpired) {
        return throwError(() => error);
      }

      // Quién era se pregunta antes de cerrar: después ya no se sabe si
      // tocaba el login del panel o el de su negocio.
      const loginUrl = session.loginUrl();

      if (!session.getRefreshToken()) {
        session.logout();
        void router.navigateByUrl(loginUrl);
        return throwError(() => error);
      }

      return refreshOnce(session).pipe(
        switchMap((token) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })),
        ),
        catchError((refreshError: unknown) => {
          session.logout();
          void router.navigateByUrl(loginUrl);
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
