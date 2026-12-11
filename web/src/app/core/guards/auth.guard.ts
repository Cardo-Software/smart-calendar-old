import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthStore } from '../../data/auth/auth.store';

/** Exige sesión; sin ella manda al login que toque conservando la URL. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    return true;
  }

  // Dentro de /n/:slug el login es el del negocio; fuera, el de cuentas.
  const match = /^\/n\/([^/]+)/.exec(state.url);
  const loginUrl = match ? `/n/${match[1]}/login` : '/login';

  return router.createUrlTree([loginUrl], { queryParams: { returnUrl: state.url } });
};
