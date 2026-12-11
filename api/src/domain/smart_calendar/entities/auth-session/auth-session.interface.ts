export const SessionSubjectKind = {
  ACCOUNT: 'ACCOUNT',
  CLIENT: 'CLIENT',
} as const;

export type SessionSubjectKind =
  (typeof SessionSubjectKind)[keyof typeof SessionSubjectKind];

export const SESSION_SUBJECT_KINDS = Object.values(SessionSubjectKind);

/**
 * Un inicio de sesión (un dispositivo). El token de refresco vigente es el
 * que lleva `token_id`; revocar la fila corta todos sus refrescos.
 */
export interface IAuthSession {
  id: string;
  business_id: string;
  subject_kind: SessionSubjectKind;
  /** Cuenta o cliente, según `subject_kind`. */
  subject_id: string;
  token_id: string;
  /** Token anterior: vale unos segundos tras rotar (refrescos simultáneos). */
  previous_token_id: string | null;
  rotated_at: Date | null;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
