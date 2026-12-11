import { Routes } from '@angular/router';

export const adminAnalyticsRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./analytics.page').then((m) => m.AnalyticsPage),
  },
];
