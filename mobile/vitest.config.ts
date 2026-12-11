import { defineConfig } from 'vitest/config';

/**
 * Configuración del runner de pruebas, que el builder `@angular/build:unit-test`
 * toma como base (ver `runnerConfig` en angular.json).
 *
 * Ionic se publica como ESM que importa directorios (`@ionic/core/components`).
 * Node no resuelve ese tipo de import, así que si Vitest lo deja como
 * dependencia externa, cualquier spec que importe un componente de Ionic
 * revienta al cargarse. Procesándolo con Vite el import sí se resuelve.
 */
export default defineConfig({
  test: {
    server: {
      deps: {
        inline: [/@ionic\/angular/, /@ionic\/core/],
      },
    },
  },
});
