import { Routes } from '@angular/router';

import { authGuard, redirectIfAuthenticatedGuard, roleGuard } from './core/guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [redirectIfAuthenticatedGuard],
    loadComponent: () =>
      import('./features/public/landing/landing').then((m) => m.Landing),
  },
  {
    path: 'login',
    canActivate: [redirectIfAuthenticatedGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'registro',
    canActivate: [redirectIfAuthenticatedGuard],
    loadComponent: () =>
      import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'admin',
    canActivate: [authGuard, roleGuard('ADMIN')],
    loadComponent: () =>
      import('./features/admin/layout/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'agenda' },
      {
        path: 'agenda',
        loadComponent: () =>
          import('./features/admin/agenda/agenda').then((m) => m.Agenda),
      },
      {
        path: 'barberos',
        loadComponent: () =>
          import('./features/admin/barbers/list/barbers-list').then(
            (m) => m.BarbersList,
          ),
      },
      {
        path: 'barberos/:barberId',
        loadComponent: () =>
          import('./features/admin/barbers/detail/barber-detail').then(
            (m) => m.BarberDetail,
          ),
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./features/admin/clients/list/clients-list').then(
            (m) => m.ClientsList,
          ),
      },
      {
        path: 'clientes/:clientId',
        loadComponent: () =>
          import('./features/admin/clients/detail/client-detail').then(
            (m) => m.ClientDetail,
          ),
      },
      {
        path: 'perfil',
        loadComponent: () =>
          import('./features/admin/business-profile/business-profile').then(
            (m) => m.BusinessProfile,
          ),
      },
    ],
  },
  {
    path: 'cliente',
    canActivate: [authGuard, roleGuard('CLIENTE')],
    loadComponent: () =>
      import('./features/cliente/layout/cliente-layout').then((m) => m.ClienteLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        // A sangre: esta vista se dibuja de borde a borde del área de contenido.
        data: { fullBleed: true },
        loadComponent: () =>
          import('./features/cliente/home/home').then((m) => m.ClienteHome),
      },
      {
        path: 'citas',
        loadComponent: () =>
          import('./features/cliente/my-appointments/my-appointments').then(
            (m) => m.MyAppointments,
          ),
      },
      {
        path: 'barberos',
        loadComponent: () =>
          import('./features/cliente/barbers/list/barbers-list').then(
            (m) => m.ClienteBarbersList,
          ),
      },
      {
        path: 'barberos/:barberId',
        loadComponent: () =>
          import('./features/cliente/barbers/detail/barber-portfolio').then(
            (m) => m.ClienteBarberPortfolio,
          ),
      },
      {
        path: 'perfil',
        loadComponent: () =>
          import('./features/cliente/my-profile/my-profile').then(
            (m) => m.MyProfile,
          ),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
