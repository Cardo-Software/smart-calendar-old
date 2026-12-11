import { Routes } from '@angular/router';

export const adminAgendaRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./agenda.page').then((m) => m.AgendaPage),
  },
];
