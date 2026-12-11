/**
 * Ficha del cliente DENTRO de un negocio (ADR 0003). `registered_at` null
 * significa cliente de mostrador: existe para la agenda pero no entra a la
 * app.
 */
export interface IClient {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  email: string | null;
  /** Opcional: entra con el código del correo y, si quiere, con contraseña. */
  password_hash: string | null;
  /** Cuándo entró por primera vez con su correo: desde ahí tiene cuenta. */
  registered_at: Date | null;
  /** Null hasta que mete el código de su correo: sin él no recibe avisos. */
  email_verified_at: Date | null;
  /** Último envío de un código, para frenar el reenvío. */
  email_verification_sent_at: Date | null;
  /** Eliminó su cuenta: la fila queda, anonimizada, por sus citas pasadas. */
  deleted_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
