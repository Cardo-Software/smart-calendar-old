import { Routes } from '@angular/router';

export const barbersRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./barbers.page').then((m) => m.BarbersPage),
  },
  {
    path: ':barberId',
    loadComponent: () =>
      import('./portfolio.page').then((m) => m.PortfolioPage),
  },
];
