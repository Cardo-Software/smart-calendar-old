import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { BusinessContextService } from '../services/business-context.service';
import { SessionService } from '../services/session.service';

/**
 * La portada, el alta del negocio y la entrada al panel: quien ya entró no
 * vuelve a verlas y sigue a lo suyo.
 */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionService);

  return session.isAuthenticated()
    ? inject(Router).parseUrl(session.homeUrl())
    : true;
};

/** El panel del negocio. Un cliente que llegue aquí vuelve a lo suyo. */
export const adminGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  return session.isBusiness() ? true : router.parseUrl(session.homeUrl());
};

/**
 * La entrada a `/n/:slug`: apunta de qué negocio es todo lo que cuelga de
 * aquí. No pide sesión —la página de un negocio es pública—, como en la web.
 */
export const businessGuard: CanActivateFn = (route) => {
  const slug = route.paramMap.get('slug');

  if (!slug) {
    return inject(Router).createUrlTree(['/']);
  }

  inject(BusinessContextService).enter(slug);
  return true;
};

/**
 * La vista de cliente del panel. Cuelga de `/admin`, así que ya sólo llega
 * quien atiende un negocio; aquí se apunta cuál es —el de su cuenta— para
 * que el escaparate y la reserva sepan qué enseñar y naveguen sin salir del
 * panel.
 */
export const clientPreviewGuard: CanActivateFn = () => {
  const slug = inject(SessionService).business()?.slug;

  if (!slug) {
    return inject(Router).createUrlTree(['/admin']);
  }

  inject(BusinessContextService).enterPreview(slug);
  return true;
};

/**
 * El escaparate y las pantallas de entrar de un negocio. Su cliente, con la
 * sesión abierta, pasa directo a sus pestañas; cualquier otro —un visitante,
 * el dueño mirando su enlace, el cliente de otro local— las ve.
 */
export const businessGuestGuard: CanActivateFn = () => {
  const business = inject(BusinessContextService);

  return business.isClientHere()
    ? inject(Router).parseUrl(business.url('tabs'))
    : true;
};

/**
 * Las pestañas del cliente. Hace falta ser cliente de ESTE negocio: sin eso,
 * a su pantalla de entrar, que al terminar lo devuelve a donde iba —el enlace
 * "Mis reservas" del correo abre sus citas, no el inicio—. En la vista de
 * cliente no hay pantalla de entrar —se entra como el cliente de ejemplo—,
 * así que ahí se vuelve al escaparate.
 */
export const clientGuard: CanActivateFn = (_route, state) => {
  const business = inject(BusinessContextService);
  const router = inject(Router);

  if (business.isClientHere()) {
    return true;
  }

  if (business.isPreview()) {
    return router.parseUrl(business.url());
  }

  return router.createUrlTree([business.url('login')], {
    queryParams: state.url ? { volver: state.url } : {},
  });
};
