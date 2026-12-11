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

import { AuthRepository } from '../../domain/auth/auth.repository';
import { isAuthFreeRequest } from '../http/auth-free-paths';

/**
 * Refresco compartido entre peticiones concurrentes.
 *
 * Si varias peticiones caen en 401 al mismo tiempo (p. ej. una pantalla que
 * dispara 3 llamadas a la vez), sólo se dispara un refreshSession(): todas se
 * suscriben al mismo observable y comparten el resultado, éxito o fallo.
 * Vive a nivel de módulo porque el interceptor funcional se reevalúa en cada
 * petición, y este estado debe sobrevivir entre ellas.
 */
let refreshInFlight$: Observable<string> | null = null;

function getRefreshedToken(authRepository: AuthRepository): Observable<string> {
  refreshInFlight$ ??= authRepository.refreshSession().pipe(
    finalize(() => {
      refreshInFlight$ = null;
    }),
    shareReplay(1),
  );

  return refreshInFlight$;
}

/**
 * Ante un 401 fuera de las rutas públicas, intenta refrescar el token una
 * vez y reintenta la petición original. Si el refresco también falla, cierra
 * la sesión local y manda al login.
 */
export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => {
  const authRepository = inject(AuthRepository);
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

      if (!authRepository.getRefreshToken()) {
        authRepository.logout();
        void router.navigateByUrl('/login');
        return throwError(() => error);
      }

      return getRefreshedToken(authRepository).pipe(
        switchMap((token) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })),
        ),
        catchError((refreshError: unknown) => {
          authRepository.logout();
          void router.navigateByUrl('/login');
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};
