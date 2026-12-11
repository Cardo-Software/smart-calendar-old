import { Routes } from '@angular/router';

export const welcomeRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./welcome.page').then((m) => m.WelcomePage),
  },
];
