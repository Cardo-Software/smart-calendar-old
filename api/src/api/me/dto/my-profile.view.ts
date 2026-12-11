import type { ClientRecord } from '../../../domain/smart_calendar/adapters/client';

/** Datos propios del cliente dentro de su negocio. */
export interface MyProfileView {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** El correo se confirmó con el código: sin eso no le llegan avisos. */
  emailVerified: boolean;
  /** Puede entrar también con contraseña: el perfil ofrece "Poner" o "Cambiar". */
  hasPassword: boolean;
}

export function toMyProfileView(client: ClientRecord): MyProfileView {
  return {
    id: client.id,
    name: client.name,
    phone: client.phone,
    email: client.email,
    emailVerified: client.emailVerified,
    hasPassword: client.hasPassword,
  };
}
