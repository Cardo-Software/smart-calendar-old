import { Routes } from '@angular/router';

export const adminServicesRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./admin-services.page').then((m) => m.AdminServicesPage),
  },
];
