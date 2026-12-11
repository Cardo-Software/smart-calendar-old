import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { ActorRole } from '../../providers/jwt';
import {
  AuthenticationException,
  AuthorizationException,
  ErrorCode,
} from '../common/exceptions';
import { IS_PUBLIC_KEY } from './public.decorator';
import type { AuthenticatedRequest } from './request-actor';
import { ROLES_KEY } from './roles.decorator';

/**
 * Comprueba el rol contra @Roles(). Corre DESPUÉS de JwtGuard.
 * Una ruta protegida sin @Roles() queda abierta a cualquier rol autenticado.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<ActorRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required?.length) {
      return true;
    }

    const actor = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>().actor;

    if (!actor) {
      // JwtGuard debería haber corrido antes; si no hay identidad aquí es que
      // el orden de guards se rompió.
      throw new AuthenticationException(
        ErrorCode.UNAUTHENTICATED,
        'Necesitas iniciar sesión para continuar.',
      );
    }

    if (!required.includes(actor.role)) {
      throw new AuthorizationException(
        ErrorCode.INSUFFICIENT_ROLE,
        'No tienes permiso para realizar esta acción.',
      );
    }

    return true;
  }
}
