/**
 * Valor neutro: ninguna build lo usa tal cual. `production` y `develop`
 * lo sustituyen por environment.production.ts / environment.develop.ts
 * (angular.json), `ng serve` por environment.development.ts y los tests por
 * environment.testing.ts.
 */
export const environment = {
  production: true,
  apiBaseUrl: '/api',
};
