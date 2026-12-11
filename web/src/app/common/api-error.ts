import { HttpErrorResponse } from '@angular/common/http';

/** Un campo inválido reportado por la validación del backend. */
export interface FieldError {
  key: string;
  message: string;
}

/**
 * Forma del error tal como lo entrega el backend (ServerException), más los
 * dos casos que no vienen de él: red caída y respuesta irreconocible. Todo
 * componente que se suscriba a una llamada HTTP recibe este tipo en el error,
 * nunca un HttpErrorResponse crudo.
 */
export interface ApiError {
  status: number;
  type: string;
  action: string;
  /** Código estable: la UI elige el mensaje por él (`errorMessage`), nunca muestra `message`. */
  code: string;
  message: string;
  parameters: Record<string, unknown> & { fields?: FieldError[] };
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

/** Traduce cualquier fallo HTTP a ApiError. */
export function normalizeApiError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;

    if (isApiError(body)) {
      return { ...body, status: error.status, parameters: body.parameters ?? {} };
    }

    if (error.status === 0) {
      return {
        status: 0,
        type: 'INTERNAL',
        action: 'RETRY',
        code: 'NETWORK_ERROR',
        message: '',
        parameters: {},
      };
    }

    return {
      status: error.status,
      type: 'INTERNAL',
      action: 'RETRY',
      code: 'UNKNOWN_ERROR',
      message: '',
      parameters: {},
    };
  }

  return {
    status: 0,
    type: 'INTERNAL',
    action: 'RETRY',
    code: 'UNKNOWN_ERROR',
    message: '',
    parameters: {},
  };
}

/** Mensajes de validación por campo, para pintarlos bajo el input. */
export function fieldErrors(error: ApiError): Record<string, string> {
  const result: Record<string, string> = {};

  for (const field of error.parameters.fields ?? []) {
    result[field.key] ??= field.message;
  }

  return result;
}
