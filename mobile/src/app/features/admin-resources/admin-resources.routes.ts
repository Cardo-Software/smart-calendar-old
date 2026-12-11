import { Routes } from '@angular/router';

export const adminResourcesRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./resources-list.page').then((m) => m.ResourcesListPage),
  },
  {
    path: ':resourceId',
    loadComponent: () =>
      import('./resource-editor.page').then((m) => m.ResourceEditorPage),
  },
];
