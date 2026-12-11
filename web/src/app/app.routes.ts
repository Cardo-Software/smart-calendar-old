import { Routes } from '@angular/router';

import { authGuard, kindGuard, ownerGuard, redirectIfAuthenticatedGuard } from './core/guards';

/**
 * Todo es lazy. Tres mundos:
 *   /                 marketing + onboarding + login de cuentas
 *   /admin/*          panel del negocio (cuentas OWNER/STAFF)
 *   /n/:slug/*        página pública del negocio + portal de sus clientes
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./ui/pages/landing/landing').then((m) => m.LandingPage),
  },
  {
    path: 'registrar-negocio',
    canActivate: [redirectIfAuthenticatedGuard],
    loadComponent: () =>
      import('./ui/pages/onboarding/signup-business').then((m) => m.SignupBusinessPage),
  },
  {
    path: 'login',
    canActivate: [redirectIfAuthenticatedGuard],
    loadComponent: () => import('./ui/pages/auth/login').then((m) => m.LoginPage),
  },
  {
    path: 'eliminar-negocio',
    loadComponent: () =>
      import('./ui/pages/auth/delete-business').then((m) => m.DeleteBusinessPage),
  },
  {
    path: 'cambiar-correo',
    loadComponent: () =>
      import('./ui/pages/auth/confirm-email-change').then((m) => m.ConfirmEmailChangePage),
  },
  {
    path: 'admin',
    canActivate: [authGuard, kindGuard('ACCOUNT')],
    loadComponent: () => import('./ui/shared/layout/admin-shell').then((m) => m.AdminShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        loadComponent: () =>
          import('./ui/pages/admin/dashboard/dashboard').then((m) => m.DashboardPage),
      },
      {
        path: 'analitica',
        loadComponent: () =>
          import('./ui/pages/admin/analytics/analytics').then((m) => m.AnalyticsPage),
      },
      {
        path: 'agenda',
        loadComponent: () => import('./ui/pages/admin/agenda/agenda').then((m) => m.AgendaPage),
      },
      {
        path: 'recursos',
        loadComponent: () =>
          import('./ui/pages/admin/resources/resources-list').then((m) => m.ResourcesListPage),
        // El plano con cambios sin guardar pregunta antes de salir.
        canDeactivate: [(page: { canLeave(): Promise<boolean> }) => page.canLeave()],
      },
      {
        path: 'recursos/:resourceId',
        loadComponent: () =>
          import('./ui/pages/admin/resources/resource-detail').then((m) => m.ResourceDetailPage),
      },
      {
        path: 'servicios',
        loadComponent: () =>
          import('./ui/pages/admin/services/services-list').then((m) => m.ServicesListPage),
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./ui/pages/admin/clients/clients-list').then((m) => m.ClientsListPage),
      },
      {
        path: 'clientes/:clientId',
        loadComponent: () =>
          import('./ui/pages/admin/clients/client-detail').then((m) => m.ClientDetailPage),
      },
      {
        path: 'negocio',
        canActivate: [ownerGuard],
        loadComponent: () =>
          import('./ui/pages/admin/business/business-settings').then((m) => m.BusinessSettingsPage),
      },
    ],
  },
  {
    path: 'n/:slug',
    loadComponent: () => import('./ui/shared/layout/public-shell').then((m) => m.PublicShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./ui/pages/public/business-home/business-home').then((m) => m.BusinessHomePage),
      },
      {
        path: 'recursos/:resourceId',
        loadComponent: () =>
          import('./ui/pages/public/resource-detail/resource-detail').then(
            (m) => m.PublicResourceDetailPage,
          ),
      },
      {
        path: 'login',
        canActivate: [redirectIfAuthenticatedGuard],
        loadComponent: () =>
          import('./ui/pages/public/client-auth/client-login').then((m) => m.ClientLoginPage),
      },
      {
        path: 'registro',
        canActivate: [redirectIfAuthenticatedGuard],
        loadComponent: () =>
          import('./ui/pages/public/client-auth/client-register').then((m) => m.ClientRegisterPage),
      },
      {
        path: 'eliminar-cuenta',
        loadComponent: () =>
          import('./ui/pages/public/client-auth/client-delete-account').then(
            (m) => m.ClientDeleteAccountPage,
          ),
      },
      {
        path: 'mis-reservas',
        canActivate: [authGuard, kindGuard('CLIENT')],
        loadComponent: () =>
          import('./ui/pages/public/my-bookings/my-bookings').then((m) => m.MyBookingsPage),
      },
      {
        path: 'perfil',
        canActivate: [authGuard, kindGuard('CLIENT')],
        loadComponent: () =>
          import('./ui/pages/public/my-profile/my-profile').then((m) => m.MyProfilePage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
