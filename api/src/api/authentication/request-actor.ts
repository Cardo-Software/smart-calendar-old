import type { FastifyRequest } from 'fastify';

import type { ActorKind, ActorRole } from '../../providers/jwt';

/**
 * Identidad que JwtGuard adjunta a la petición tras validar el token.
 * `businessId` es el tenant: los casos de uso filtran SIEMPRE por él.
 */
export interface RequestActor {
  /** Id de la cuenta (ACCOUNT) o del cliente (CLIENT). */
  id: string;
  kind: ActorKind;
  role: ActorRole;
  businessId: string;
  /** Sesión (`auth_session`) del token: para cerrar las demás y no ésta. */
  sessionId: string;
}

export type AuthenticatedRequest = FastifyRequest & {
  actor?: RequestActor;
};
