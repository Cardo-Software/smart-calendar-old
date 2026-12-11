/** Ficha del cliente SIN hash: lo que cualquier feature puede ver. */
export interface ClientRecord {
  readonly id: string;
  readonly businessId: string;
  readonly name: string;
  readonly phone: string;
  readonly email: string | null;
  /** true si el cliente se registró y puede entrar a la app. */
  readonly hasAccess: boolean;
  /** Puede entrar también con contraseña (si no, sólo con el código). */
  readonly hasPassword: boolean;
  /** El correo se confirmó con el código: sólo entonces se le escribe. */
  readonly emailVerified: boolean;
}

/** Ficha CON hash. Sólo la recibe autenticación (CQ-14). */
export interface ClientCredentialsRecord extends ClientRecord {
  readonly passwordHash: string | null;
}
