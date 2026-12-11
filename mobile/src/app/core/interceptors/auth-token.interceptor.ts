import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { isAuthFreeRequest } from '../services/auth-free-paths';
import { SessionService } from '../services/session.service';

/** Pone el Bearer en todo lo que no sea una ruta pública del backend. */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (isAuthFreeRequest(req.url)) {
    return next(req);
  }

  const token = inject(SessionService).getAccessToken();

  return token
    ? next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }))
    : next(req);
};
