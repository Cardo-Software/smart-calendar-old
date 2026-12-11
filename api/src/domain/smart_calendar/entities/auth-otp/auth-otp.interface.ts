import type { SessionSubjectKind } from '../auth-session/auth-session.interface';

export const OtpPurpose = {
  /** Registrarse o entrar: valida el correo y abre sesión. */
  SIGN_IN: 'SIGN_IN',
  /** Confirmar un correo nuevo desde el perfil, ya con sesión. */
  VERIFY_EMAIL: 'VERIFY_EMAIL',
} as const;

export type OtpPurpose = (typeof OtpPurpose)[keyof typeof OtpPurpose];

export const OTP_PURPOSES = Object.values(OtpPurpose);

/**
 * Un código de un solo uso enviado por correo. Sólo se guarda su hash: quien
 * lea la tabla no puede entrar con él.
 */
export interface IAuthOtp {
  id: string;
  business_id: string;
  subject_kind: SessionSubjectKind;
  /** Cuenta o cliente, según `subject_kind`. */
  subject_id: string;
  purpose: OtpPurpose;
  /** El correo al que se mandó: si la persona lo cambia, el código no vale. */
  email: string;
  code_hash: string;
  /** Intentos fallidos; al quinto el código se anula. */
  attempts: number;
  expires_at: Date;
  /** Usado, sustituido por otro o anulado por fallos. */
  consumed_at: Date | null;
  created_at: Date;
}
