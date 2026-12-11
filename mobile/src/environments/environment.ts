export const environment = {
  production: false,
  /**
   * Ruta relativa a propósito: en desarrollo la API no se llama directamente,
   * sino a través del proxy del servidor de Angular (ver proxy.conf.json), que
   * reenvía /api a localhost:3000.
   *
   * Así la app y la API comparten origen, y la misma compilación sirve abierta
   * en el PC, en el móvil por USB con `adb reverse` y en el móvil por Wi-Fi con
   * la IP de la máquina —sin tocar este archivo, sin CORS y sin abrir el puerto
   * de la API en el firewall.
   *
   * En la app nativa no hay servidor de desarrollo que haga de proxy: allí vale
   * environment.prod.ts, con la URL completa del backend.
   */
  apiUrl: '/api',
  /**
   * El origen del enlace público de cada negocio (`<publicUrl>/n/<slug>`).
   * Vacío es "donde corre la app": en desarrollo, la IP del PC y el puerto
   * del servidor, que es justo lo que un móvil de la misma red sabe abrir.
   */
  publicUrl: '',
  /**
   * El negocio del botón "Ver demo" de la portada. Es el de la estética de
   * ejemplo que siembra `npm run db:seed`.
   */
  demoBusinessSlug: 'estetica-luz',
};
