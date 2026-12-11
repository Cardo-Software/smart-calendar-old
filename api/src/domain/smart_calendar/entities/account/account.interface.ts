export const AccountRole = {
  OWNER: 'OWNER',
  STAFF: 'STAFF',
} as const;

export type AccountRole = (typeof AccountRole)[keyof typeof AccountRole];

export const ACCOUNT_ROLES = Object.values(AccountRole);

/** Cuenta que administra un negocio. Email único en toda la plataforma. */
export interface IAccount {
  id: string;
  business_id: string;
  email: string;
  /** Null si el dueño sólo entra con el código del correo. */
  password_hash: string | null;
  name: string;
  role: AccountRole;
  /** Null hasta que el dueño mete el código del correo: sin él no entra. */
  email_verified_at: Date | null;
  /** Último envío de un código, para frenar el reenvío. */
  email_verification_sent_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
