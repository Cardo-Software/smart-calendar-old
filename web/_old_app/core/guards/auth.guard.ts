import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthRepository } from '../../domain/auth/auth.repository';

/** Exige sesión iniciada. Sin ella, redirige a /login. */
export const authGuard: CanActivateFn = () => {
  const authRepository = inject(AuthRepository);
  const router = inject(Router);

  if (authRepository.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/login']);
};
