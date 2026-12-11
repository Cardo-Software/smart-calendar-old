/**
 * Desarrollo local: la API corre en otro puerto (CORS habilitado), en la
 * misma máquina que sirve la web. Con el host de la página (y no
 * `localhost`) también funciona abierta desde otra computadora del Wi-Fi.
 */
export const environment = {
  production: false,
  apiBaseUrl: `http://${globalThis.location?.hostname || 'localhost'}:3000/api`,
};
