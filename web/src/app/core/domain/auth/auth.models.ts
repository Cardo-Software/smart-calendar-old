import type { BusinessType } from '../business/business.models';

export type ActorKind = 'ACCOUNT' | 'CLIENT';
export type ActorRole = 'OWNER' | 'STAFF' | 'CLIENT';

export interface SessionUser {
  id: string;
  kind: ActorKind;
  role: ActorRole;
  name: string;
  email: string | null;
  /**
   * Puede entrar también con contraseña. Falta en las sesiones guardadas
   * antes de que existiera: el siguiente refresco lo trae.
   */
  hasPassword?: boolean;
}

export interface SessionBusiness {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  timezone: string;
}

/** Respuesta común de alta, login y refresco. */
export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: SessionUser;
  business: SessionBusiness;
}

/**
 * Respuesta del alta del negocio y del registro del cliente: no abren sesión.
 * Se entra con el código que llega al correo.
 */
export interface CodeSentResult {
  verificationRequired: true;
  email: string;
}

export type SignupBusinessResult = CodeSentResult;
export type RegisterClientResult = CodeSentResult;

export interface SignupBusinessPayload {
  businessName: string;
  businessType: BusinessType;
  slug?: string;
  timezone?: string;
  address?: string | null;
  phone?: string | null;
  ownerName: string;
  email: string;
  /** Opcional: se entra con el código y la contraseña se pone después. */
  password?: string;
}

export interface LoginAccountPayload {
  email: string;
  password: string;
}

export interface RegisterClientPayload {
  name: string;
  phone: string;
  /** Con él entra: ahí llegan el código y los avisos. */
  email: string;
  password?: string;
}

/** Entrar con contraseña: sólo con el correo. */
export interface LoginClientPayload {
  email: string;
  password: string;
}

/** Poner la primera contraseña o cambiarla; si ya había una, va la actual. */
export interface ChangePasswordPayload {
  currentPassword?: string;
  newPassword: string;
}
