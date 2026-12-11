/** Ficha del propio cliente, la que ve y edita desde "Mi perfil". */
export interface MyProfile {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** El correo se confirmó con el código: sólo entonces le llegan avisos. */
  emailVerified: boolean;
  /** Puede entrar también con contraseña: el perfil ofrece "Poner" o "Cambiar". */
  hasPassword: boolean;
}

/** Parcial: sólo los campos presentes se modifican. */
export interface UpdateMyProfileRequest {
  name?: string;
  /** Con lada, en el formato que valida el backend: +52 y 10 dígitos. */
  phone?: string;
  /** Con él entra: se puede cambiar, pero no quitar. */
  email?: string;
  /** Poner la contraseña o cambiarla; si ya tiene una, va la actual. */
  currentPassword?: string;
  newPassword?: string;
}
