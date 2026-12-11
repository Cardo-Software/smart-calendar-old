/**
 * Categoría del error. Viaja en el campo `type` del envelope y permite al
 * cliente decidir el tratamiento sin parsear el mensaje.
 */
export const ErrorType = {
  VALIDATION: 'VALIDATION',
  AUTHENTICATION: 'AUTHENTICATION',
  AUTHORIZATION: 'AUTHORIZATION',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  BUSINESS_RULE: 'BUSINESS_RULE',
  /** Demasiadas peticiones desde el mismo origen en poco tiempo. */
  RATE_LIMIT: 'RATE_LIMIT',
  INTERNAL: 'INTERNAL',
} as const;

export type ErrorType = (typeof ErrorType)[keyof typeof ErrorType];

/**
 * Qué debe hacer el cliente al recibir el error. Viaja en `action`.
 */
export const ErrorAction = {
  /** Mostrar `message` al usuario; puede corregir y reintentar. */
  SHOW_MESSAGE: 'SHOW_MESSAGE',
  /** Fallo transitorio: reintentar la misma operación tiene sentido. */
  RETRY: 'RETRY',
  /** Sesión inválida o expirada: renovar token o volver al login. */
  REAUTHENTICATE: 'REAUTHENTICATE',
  /** No hay acción posible para el usuario. */
  NONE: 'NONE',
} as const;

export type ErrorAction = (typeof ErrorAction)[keyof typeof ErrorAction];
