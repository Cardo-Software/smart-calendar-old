import { Routes } from '@angular/router';

import { businessGuestGuard, clientGuard } from '../../core/guards/auth.guard';
import { ClientPreviewPage } from './client-preview.page';

/**
 * Lo mismo que cuelga de `/n/:slug`: el escaparate y la reserva de quien abre
 * el enlace y, en cuanto "entra", las pestañas del cliente. Son las mismas
 * pantallas y las mismas guardas, no una copia, así que lo que el dueño cambie
 * en el panel se ve aquí igual que lo verá su cliente.
 *
 * No están la entrada ni el registro: en la vista no hay cuenta que crear, se
 * entra como el cliente de ejemplo.
 */
export const clientPreviewRoutes: Routes = [
  {
    path: '',
    component: ClientPreviewPage,
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [businessGuestGuard],
        loadChildren: () =>
          import('../home/welcome.routes').then((m) => m.welcomeRoutes),
      },
      {
        path: 'reservar',
        canActivate: [businessGuestGuard],
        loadChildren: () =>
          import('../booking/booking.routes').then((m) => m.bookingRoutes),
      },
      {
        path: 'tabs',
        canActivate: [clientGuard],
        loadChildren: () =>
          import('../tabs/tabs.routes').then((m) => m.tabsRoutes),
      },
    ],
  },
];
