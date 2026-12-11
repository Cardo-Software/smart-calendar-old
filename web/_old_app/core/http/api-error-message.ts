import { ApiError, isApiError } from './api-error';

/** Mensaje listo para mostrar al usuario, exista o no el envelope del backend. */
export function apiErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    return (error as ApiError).message;
  }

  return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}
