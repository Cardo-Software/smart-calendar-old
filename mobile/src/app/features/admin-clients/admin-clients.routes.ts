import { Routes } from '@angular/router';

export const adminClientsRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./admin-clients.page').then((m) => m.AdminClientsPage),
  },
  {
    path: ':clientId',
    loadComponent: () =>
      import('./client-detail.page').then((m) => m.ClientDetailPage),
  },
];
