import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { AuthRepository } from '../../domain/auth/auth.repository';
import { isAuthFreeRequest } from '../http/auth-free-paths';

/** Adjunta el Bearer token a toda petición que no sea @Public() en el backend. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (isAuthFreeRequest(req.url)) {
    return next(req);
  }

  const token = inject(AuthRepository).getAccessToken();

  if (!token) {
    return next(req);
  }

  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
