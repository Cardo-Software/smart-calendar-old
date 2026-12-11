import { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

/**
 * Un destino es una pestaña sólo si se visita a menudo y de forma
 * independiente. Las cuatro son las mismas secciones que el menú del cliente
 * en la web. Reservar es la excepción: sigue siendo una ruta normal, pero la
 * barra le da el botón central porque es la acción por la que existe la app
 * y llegar a ella desde el fondo de la pantalla de inicio era un rodeo. El
 * portafolio de un barbero sí se queda como ruta suelta: se entra desde una
 * ficha y se vuelve atrás.
 */
export const tabsRoutes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      {
        path: 'inicio',
        loadChildren: () =>
          import('../home/home.routes').then((m) => m.homeRoutes),
      },
      {
        path: 'citas',
        loadChildren: () =>
          import('../appointments/appointments.routes').then(
            (m) => m.appointmentsRoutes,
          ),
      },
      {
        path: 'barberos',
        loadChildren: () =>
          import('../barbers/barbers.routes').then((m) => m.barbersRoutes),
      },
      {
        path: 'perfil',
        loadChildren: () =>
          import('../profile/profile.routes').then((m) => m.profileRoutes),
      },
      {
        path: 'reservar',
        loadChildren: () =>
          import('../booking/booking.routes').then((m) => m.bookingRoutes),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
];
