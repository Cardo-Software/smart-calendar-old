import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { TokenService } from '../../providers/jwt';
import { AuthenticationException, ErrorCode } from '../common/exceptions';
import { IS_PUBLIC_KEY } from './public.decorator';
import type { AuthenticatedRequest } from './request-actor';

/**
 * Valida el token de acceso y adjunta la identidad a la petición.
 * Se registra ANTES que RolesGuard: sin identidad no hay rol que evaluar.
 */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request.headers.authorization);

    if (!token) {
      throw new AuthenticationException(
        ErrorCode.UNAUTHENTICATED,
        'Necesitas iniciar sesión para continuar.',
      );
    }

    const claims = await this.tokens.verifyAccess(token);

    request.actor = {
      id: claims.sub,
      kind: claims.kind,
      role: claims.role,
      businessId: claims.businessId,
      sessionId: claims.sid,
    };

    return true;
  }

  private extractBearerToken(header: string | undefined): string | null {
    if (!header) {
      return null;
    }

    const [scheme, value] = header.split(' ');

    if (scheme?.toLowerCase() !== 'bearer' || !value) {
      return null;
    }

    return value;
  }
}
