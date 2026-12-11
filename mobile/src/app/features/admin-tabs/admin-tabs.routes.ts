import { Routes } from '@angular/router';

import { clientPreviewGuard } from '../../core/guards/auth.guard';
import { AdminTabsPage } from './admin-tabs.page';

/**
 * Las secciones del panel. Las fichas —un recurso, un cliente— y el catálogo
 * de servicios son rutas normales dentro del cascarón: se llega a ellas desde
 * su lista y se vuelve atrás.
 *
 * La vista de cliente va aparte, fuera del cascarón: es la app del cliente a
 * pantalla completa, y la barra de pestañas del panel no pinta nada en ella.
 */
export const adminTabsRoutes: Routes = [
  {
    path: 'vista-cliente',
    canActivate: [clientPreviewGuard],
    loadChildren: () =>
      import('../client-preview/client-preview.routes').then(
        (m) => m.clientPreviewRoutes,
      ),
  },
  {
    path: '',
    component: AdminTabsPage,
    children: [
      {
        path: 'inicio',
        loadChildren: () =>
          import('../admin-dashboard/admin-dashboard.routes').then(
            (m) => m.adminDashboardRoutes,
          ),
      },
      {
        path: 'agenda',
        loadChildren: () =>
          import('../admin-agenda/admin-agenda.routes').then(
            (m) => m.adminAgendaRoutes,
          ),
      },
      {
        path: 'recursos',
        loadChildren: () =>
          import('../admin-resources/admin-resources.routes').then(
            (m) => m.adminResourcesRoutes,
          ),
      },
      {
        path: 'clientes',
        loadChildren: () =>
          import('../admin-clients/admin-clients.routes').then(
            (m) => m.adminClientsRoutes,
          ),
      },
      {
        path: 'negocio',
        loadChildren: () =>
          import('../admin-business/admin-business.routes').then(
            (m) => m.adminBusinessRoutes,
          ),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
];
