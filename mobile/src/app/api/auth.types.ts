/**
 * Qué clase de cuenta entró. El backend es multi-negocio: una cuenta ACCOUNT
 * administra el local, un CLIENT es quien reserva en él (ADR 0003).
 */
export type ActorKind = 'ACCOUNT' | 'CLIENT';

/** Papel dentro del negocio. CLIENT siempre viene con kind CLIENT. */
export type ActorRole = 'OWNER' | 'STAFF' | 'CLIENT';

/** Giro del negocio; decide el vocabulario de las pantallas. */
export type BusinessType =
  | 'BARBERSHOP'
  | 'SALON'
  | 'SPA'
  | 'CLINIC'
  | 'RESTAURANT'
  | 'OTHER';

/**
 * Alta de un negocio: el local y la cuenta de su dueño en una sola petición.
 * No abre sesión: llega un código al correo del dueño.
 */
export interface SignupBusinessRequest {
  businessName: string;
  businessType: BusinessType;
  /** La dirección pública, `/n/<slug>`. Sin ella el backend la saca del nombre. */
  slug?: string;
  /** Zona IANA, p. ej. America/Mexico_City. */
  timezone?: string;
  address?: string | null;
  phone?: string | null;
  ownerName: string;
  email: string;
  /** Opcional: se entra con el código y la contraseña se pone después. */
  password?: string;
}

/** Entrar con contraseña, para el cliente que se puso una. Sólo con correo. */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Entrada de una cuenta del negocio. Va por su propia ruta y con el correo
 * como identificador: es único en toda la plataforma, así que quien
 * administra no tiene que decir en qué local entra.
 */
export interface LoginAccountRequest {
  email: string;
  password: string;
}

export interface RegisterClientRequest {
  name: string;
  /** Con prefijo. Dato de contacto para el negocio. */
  phone: string;
  /** Con él entra: ahí le llega el código y los avisos de sus citas. */
  email: string;
  /** Opcional: se entra con el código y la contraseña se pone después. */
  password?: string;
}

/** "Mándame un código". El backend responde igual exista la cuenta o no. */
export interface RequestCodeRequest {
  email: string;
}

/** Los 6 dígitos que llegaron al correo. */
export interface VerifyCodeRequest {
  email: string;
  code: string;
}

/** Poner la primera contraseña o cambiarla; si ya había una, va la actual. */
export interface ChangePasswordRequest {
  currentPassword?: string;
  newPassword: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

/**
 * Lo que responden el alta del negocio y el registro del cliente: no abren
 * sesión. Se entra con el código que llega al correo, así nadie se da de
 * alta con un correo ajeno.
 */
export interface CodeSentResult {
  verificationRequired: true;
  /** A dónde salió el código, para decírselo. */
  email: string;
}

export type SignupBusinessResult = CodeSentResult;
export type RegisterClientResult = CodeSentResult;

/** Quién entró, con lo justo para decidir qué pantallas mostrar. */
export interface AuthenticatedProfile {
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

/** El negocio de la sesión, para enrutar sin otra llamada. */
export interface SessionBusiness {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  timezone: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  /** Segundos de vida que le quedan al token de acceso. */
  expiresIn: number;
  user: AuthenticatedProfile;
  business: SessionBusiness;
}
