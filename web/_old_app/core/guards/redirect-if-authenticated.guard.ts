import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthRepository } from '../../domain/auth/auth.repository';

/**
 * Para rutas públicas (landing, login, registro): si ya hay sesión, no tiene
 * sentido mostrarle esa pantalla a alguien que ya puede agendar directo — se
 * le manda a su panel. Inverso de authGuard.
 */
export const redirectIfAuthenticatedGuard: CanActivateFn = () => {
  const authRepository = inject(AuthRepository);
  const router = inject(Router);

  const user = authRepository.currentUser();

  if (!user) {
    return true;
  }

  return router.createUrlTree([user.role === 'ADMIN' ? '/admin' : '/cliente']);
};
