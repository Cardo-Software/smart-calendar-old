import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthStore } from '../../../data/auth/auth.store';
import { isAuthFreeRequest } from '../auth-free-paths';

/** Evita que varios 401 simultáneos disparen varias redirecciones. */
let redirecting = false;

/**
 * Ante un 401 fuera de las rutas públicas intenta UN refresco (single-flight
 * en AuthStore) y reintenta la petición original; si también falla, cierra la
 * sesión local y manda al login con `returnUrl` y `razon=expiro`.
 */
export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  const expire = (error: unknown) => {
    const loginUrl = auth.loginUrlForCurrentSession();
    auth.clear();

    if (!redirecting) {
      redirecting = true;
      void router
        .navigate([loginUrl], { queryParams: { returnUrl: router.url, razon: 'expiro' } })
        .finally(() => {
          redirecting = false;
        });
    }

    return throwError(() => error);
  };

  return next(req).pipe(
    catchError((error: unknown) => {
      const sessionExpired =
        error instanceof HttpErrorResponse && error.status === 401 && !isAuthFreeRequest(req.url);

      if (!sessionExpired) {
        return throwError(() => error);
      }

      if (!auth.refreshToken()) {
        return expire(error);
      }

      return auth.refresh().pipe(
        switchMap((session) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${session.accessToken}` } })),
        ),
        catchError((refreshError: unknown) => expire(refreshError)),
      );
    }),
  );
};
