/**
 * Rutas que no requieren (ni deben esperar) un token de acceso: son las
 * @Public() del backend. auth.interceptor no les adjunta el header, y
 * unauthorized.interceptor nunca intenta refrescar por un 401 en ellas —
 * un login fallido es un login fallido, no una sesión expirada.
 */
const AUTH_FREE_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

export function isAuthFreeRequest(url: string): boolean {
  return AUTH_FREE_PATHS.some((path) => url.includes(path));
}
