import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import type { UserRole } from '../../api/auth.api';
import { AuthRepository } from '../../domain/auth/auth.repository';

/**
 * Restringe la ruta a los roles indicados. Se usa junto a authGuard (no en
 * su lugar): éste exige sesión, aquél exige además el rol correcto.
 *
 * @example canActivate: [authGuard, roleGuard('ADMIN')]
 */
export function roleGuard(...roles: UserRole[]): CanActivateFn {
  return () => {
    const authRepository = inject(AuthRepository);
    const router = inject(Router);
    const user = authRepository.currentUser();

    if (user && roles.includes(user.role)) {
      return true;
    }

    return router.createUrlTree(['/login']);
  };
}
