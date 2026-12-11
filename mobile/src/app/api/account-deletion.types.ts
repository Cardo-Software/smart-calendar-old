/**
 * Pedir la baja exige la contraseña si se tiene una: una sesión olvidada
 * abierta no basta. Sin contraseña, lo confirma el enlace del correo.
 */
export interface DeletionRequest {
  password?: string;
}

/**
 * Qué pasó al pedir la baja. Con correo confirmado llega un enlace y la baja
 * espera a que se abra; sin él (un cliente sin correo) se hace en el momento.
 */
export type DeletionRequestResult =
  | { status: 'EMAIL_SENT'; email: string }
  | { status: 'DELETED' };
