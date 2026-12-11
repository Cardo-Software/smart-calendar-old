import { Routes } from '@angular/router';

import {
  adminGuard,
  businessGuard,
  businessGuestGuard,
  clientGuard,
  guestGuard,
} from './core/guards/auth.guard';

/**
 * Dos mundos, los mismos que en la web:
 *
 *   /              la portada, el alta del negocio y la entrada al panel
 *   /admin/*       el panel del negocio (cuentas OWNER/STAFF)
 *   /n/:slug/*     la página pública de un negocio y lo de sus clientes
 *
 * Lo primero que abre la app es la portada, que le habla al dueño. El cliente
 * llega por el enlace de su negocio, el que el dueño recibe al darlo de alta.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestGuard],
    loadChildren: () =>
      import('./features/landing/landing.routes').then((m) => m.landingRoutes),
  },
  {
    path: '',
    loadChildren: () =>
      import('./features/auth/auth.routes').then((m) => m.accountAuthRoutes),
  },
  /*
   * El panel del negocio. Es un cascarón aparte y no una pestaña más del
   * cliente: no comparten ni una pantalla, y meterlas juntas obligaría a
   * esconder media app en cada vista según el rol.
   */
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadChildren: () =>
      import('./features/admin-tabs/admin-tabs.routes').then(
        (m) => m.adminTabsRoutes,
      ),
  },
  /*
   * La página de un negocio. No pide sesión: el escaparate y el asistente de
   * reserva son públicos, y la cuenta se pide al final, al confirmar. Sólo
   * las pestañas del cliente exigen que haya entrado, y en ESTE negocio.
   */
  {
    path: 'n/:slug',
    canActivate: [businessGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [businessGuestGuard],
        loadChildren: () =>
          import('./features/home/welcome.routes').then((m) => m.welcomeRoutes),
      },
      {
        path: 'reservar',
        canActivate: [businessGuestGuard],
        loadChildren: () =>
          import('./features/booking/booking.routes').then(
            (m) => m.bookingRoutes,
          ),
      },
      {
        path: 'tabs',
        canActivate: [clientGuard],
        loadChildren: () =>
          import('./features/tabs/tabs.routes').then((m) => m.tabsRoutes),
      },
      /*
       * Los botones "Reagendar" y "Ver mis reservas" de los correos apuntan
       * aquí, la ruta de la web. En la app son las citas de sus pestañas.
       */
      { path: 'mis-reservas', redirectTo: 'tabs/citas' },
      {
        path: '',
        loadChildren: () =>
          import('./features/auth/auth.routes').then((m) => m.clientAuthRoutes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
