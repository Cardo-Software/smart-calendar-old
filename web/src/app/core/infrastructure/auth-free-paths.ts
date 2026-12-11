/**
 * Rutas @Public() de auth: `authInterceptor` no les adjunta token y
 * `unauthorizedInterceptor` nunca intenta refrescar por un 401 en ellas: un
 * login fallido es un login fallido, no una sesión expirada.
 */
const AUTH_FREE_PATTERNS = [
  /\/auth\/(login|signup-business|refresh|otp\/request|otp\/verify|logout|delete-business)$/,
  /\/public\/[^/]+\/auth\//,
];

export function isAuthFreeRequest(url: string): boolean {
  return AUTH_FREE_PATTERNS.some((pattern) => pattern.test(url));
}
