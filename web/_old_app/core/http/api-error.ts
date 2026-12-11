/**
 * Forma del error tal como lo entrega el backend (ServerException). Todo
 * componente que se suscriba a una llamada HTTP recibe este tipo en el error,
 * nunca un HttpErrorResponse crudo.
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
