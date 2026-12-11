import { SetMetadata } from '@nestjs/common';

import type { ActorRole } from '../../providers/jwt';

export const ROLES_KEY = 'auth:roles';

/**
 * Restringe la ruta a los roles indicados.
 *
 * @example @Roles('OWNER')
 * @example @Roles('OWNER', 'STAFF')
 */
export const Roles = (...roles: ActorRole[]) => SetMetadata(ROLES_KEY, roles);
