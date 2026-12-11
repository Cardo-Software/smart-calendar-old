import { Routes } from '@angular/router';

export const adminDashboardRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./dashboard.page').then((m) => m.DashboardPage),
  },
  // Cuelga del inicio y no de una pestaña propia: en la barra ya no cabe otra.
  {
    path: 'analitica',
    loadChildren: () =>
      import('../admin-analytics/admin-analytics.routes').then(
        (m) => m.adminAnalyticsRoutes,
      ),
  },
];
