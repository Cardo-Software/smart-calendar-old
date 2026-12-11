import type { BusinessType } from '../../../domain/smart_calendar/entities';
import type { ActorKind, ActorRole } from '../../../providers/jwt';

/** Negocio al que pertenece la sesión: lo que la app necesita para enrutar
 *  y elegir vocabulario sin otra llamada. */
export interface SessionBusiness {
  id: string;
  slug: string;
  name: string;
  type: BusinessType;
  timezone: string;
}

/** Perfil que la app necesita para decidir qué pantallas mostrar. */
export interface SessionUser {
  id: string;
  kind: ActorKind;
  role: ActorRole;
  name: string;
  email: string | null;
  /** Puede entrar también con contraseña: la app ofrece "Poner" o "Cambiar". */
  hasPassword: boolean;
}

/** Respuesta común de alta, login y refresco. */
export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  /** Segundos de vida restantes del token de acceso. */
  expiresIn: number;
  user: SessionUser;
  business: SessionBusiness;
}
