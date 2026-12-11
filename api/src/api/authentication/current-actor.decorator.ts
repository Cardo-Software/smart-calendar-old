import { ExecutionContext, createParamDecorator } from '@nestjs/common';

import { AuthenticationException, ErrorCode } from '../common/exceptions';
import type { AuthenticatedRequest, RequestActor } from './request-actor';

/**
 * Inyecta la identidad autenticada en el handler.
 * Sólo válido en rutas que pasan por JwtGuard.
 */
export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestActor => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.actor) {
      // Ruta @Public() que aun así pide @CurrentActor(): error de
      // programación, no del cliente.
      throw new AuthenticationException(
        ErrorCode.UNAUTHENTICATED,
        'Necesitas iniciar sesión para continuar.',
      );
    }

    return request.actor;
  },
);
