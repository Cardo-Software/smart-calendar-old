/**
 * Rutas @Public() del backend: no llevan token y un 401 en ellas no es una
 * sesión caducada. Un login mal escrito es un login mal escrito, y no debe
 * disparar el refresco ni mandar al usuario a la pantalla de entrar.
 */
const AUTH_FREE_PATHS = [
  '/auth/signup-business',
  '/auth/otp/',
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
];

export function isAuthFreeRequest(url: string): boolean {
  return AUTH_FREE_PATHS.some((path) => url.includes(path));
}
