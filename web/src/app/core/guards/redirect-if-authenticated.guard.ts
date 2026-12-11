import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthStore } from '../../data/auth/auth.store';

/** Login/registro con sesión abierta: directo a casa. */
export const redirectIfAuthenticatedGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  return auth.isAuthenticated() ? router.createUrlTree([auth.homeUrl()]) : true;
};
