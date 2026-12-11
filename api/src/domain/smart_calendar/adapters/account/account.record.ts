import type { AccountRole } from '../../entities';

/** Cuenta SIN hash: lo que cualquier feature puede ver. */
export interface AccountRecord {
  readonly id: string;
  readonly businessId: string;
  readonly email: string;
  readonly name: string;
  readonly role: AccountRole;
  /** Puede entrar también con contraseña (si no, sólo con el código). */
  readonly hasPassword: boolean;
}

/**
 * Cuenta CON hash. Sólo la recibe autenticación (CQ-14): el hash nunca sale
 * del dominio por otro camino.
 */
export interface AccountCredentialsRecord extends AccountRecord {
  readonly passwordHash: string | null;
  /** Sin correo verificado no se abre sesión con contraseña. */
  readonly emailVerified: boolean;
}
