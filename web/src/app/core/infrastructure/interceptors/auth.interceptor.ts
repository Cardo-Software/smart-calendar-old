import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { AuthStore } from '../../../data/auth/auth.store';
import { isAuthFreeRequest } from '../auth-free-paths';

/** SÓLO adjunta el Bearer; el refresco es cosa de unauthorizedInterceptor. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (isAuthFreeRequest(req.url) || req.url.includes('/assets/')) {
    return next(req);
  }

  const token = inject(AuthStore).accessToken();

  return token ? next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })) : next(req);
};
