export interface MyProfile {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** El correo se confirmó con el código: sólo entonces le llegan avisos. */
  emailVerified: boolean;
  /** Puede entrar también con contraseña. */
  hasPassword: boolean;
}

export interface UpdateMyProfilePayload {
  name?: string;
  phone?: string;
  /** Se puede cambiar, pero no quitar: con él entra. */
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}
