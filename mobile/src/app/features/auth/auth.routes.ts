import { Routes } from '@angular/router';

import { businessGuestGuard, guestGuard } from '../../core/guards/auth.guard';

/**
 * La entrada de quien administra un negocio. Cuelga de la raíz, como en la
 * web: el alta en `/registrar-negocio` y `/login`. Las dos terminan en el
 * código que llega al correo; ya no hay enlaces que abrir.
 */
export const accountAuthRoutes: Routes = [
  {
    path: 'registrar-negocio',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./signup-business.page').then((m) => m.SignupBusinessPage),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./business-login.page').then((m) => m.BusinessLoginPage),
  },
];

/**
 * La entrada del cliente, dentro de la página de su negocio:
 * `/n/:slug/login` y `/registro`. El negocio lo pone la URL; la cuenta que se
 * abre aquí es de ese local y de ningún otro.
 */
export const clientAuthRoutes: Routes = [
  {
    path: 'login',
    canActivate: [businessGuestGuard],
    loadComponent: () => import('./login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    canActivate: [businessGuestGuard],
    loadComponent: () => import('./register.page').then((m) => m.RegisterPage),
  },
];
