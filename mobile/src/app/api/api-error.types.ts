/**
 * Forma del error tal y como lo entrega el backend (su ServerException).
 *
 * Toda suscripción a una llamada HTTP recibe esto en el canal de error, nunca
 * un HttpErrorResponse crudo: de eso se encarga errorInterceptor.
 */
export interface ApiError {
  type: string;
  action: string;
  code: string;
  message: string;
  parameters: Record<string, unknown>;
}

export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    'code' in value &&
    'message' in value
  );
}

/** Mensaje listo para enseñar, exista o no el envelope del backend. */
export function apiErrorMessage(error: unknown): string {
  return isApiError(error)
    ? error.message
    : 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}
