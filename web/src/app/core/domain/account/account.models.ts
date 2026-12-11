/**
 * Qué pasó al pedir eliminar una cuenta. Con correo confirmado llega un
 * enlace y la baja espera a que se abra; sin él (cliente sin correo) se hace
 * en el momento.
 */
export type DeletionRequestResult = { status: 'EMAIL_SENT'; email: string } | { status: 'DELETED' };

/** Al pedir cambiar el correo de acceso: el enlace salió hacia el correo nuevo. */
export interface EmailChangeRequestResult {
  status: 'EMAIL_SENT';
  email: string;
}

/** Al abrir el enlace: la cuenta y el correo con el que entra desde ahora. */
export interface EmailChangeResult {
  accountId: string;
  email: string;
}
