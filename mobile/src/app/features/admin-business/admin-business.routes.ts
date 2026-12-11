import { Routes } from '@angular/router';

export const adminBusinessRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./admin-business.page').then((m) => m.AdminBusinessPage),
  },
  /*
   * El catálogo cuelga de aquí y no de una pestaña propia: es configuración
   * del negocio, como la ficha, y en una barra de teléfono no cabía una sexta.
   */
  // El horario de un restaurante y, debajo, el de cada zona de mesas.
  {
    path: 'horario',
    loadComponent: () =>
      import('./opening-hours.page').then((m) => m.OpeningHoursPage),
  },
  {
    path: 'horario/zona/:zoneId',
    loadComponent: () =>
      import('./zone-hours.page').then((m) => m.ZoneHoursPage),
  },
  {
    path: 'servicios',
    loadChildren: () =>
      import('../admin-services/admin-services.routes').then(
        (m) => m.adminServicesRoutes,
      ),
  },
];
