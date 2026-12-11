import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import type { ActorKind } from '../../core/domain/auth/auth.models';
import { AuthStore } from '../../data/auth/auth.store';

/**
 * Restringe una rama a un tipo de identidad. Una cuenta de negocio no pinta
 * nada en el portal del cliente y viceversa: se redirige a su inicio.
 */
export function kindGuard(kind: ActorKind): CanActivateFn {
  return () => {
    const auth = inject(AuthStore);
    const router = inject(Router);

    return auth.user()?.kind === kind ? true : router.createUrlTree([auth.homeUrl()]);
  };
}

/** Sólo el dueño configura el negocio. */
export const ownerGuard: CanActivateFn = () => {
  const auth = inject(AuthStore);
  const router = inject(Router);

  return auth.isOwner() ? true : router.createUrlTree(['/admin']);
};
