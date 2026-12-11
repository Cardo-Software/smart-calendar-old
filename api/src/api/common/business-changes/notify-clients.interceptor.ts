import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';

import {
  BusinessChangesService,
  type BusinessChangeTopic,
} from '../../../providers/business-changes';
import type { AuthenticatedRequest } from '../../authentication/request-actor';
import { NOTIFY_CLIENTS_KEY } from './notify-clients.decorator';

/**
 * El otro lado de `@NotifyClients()`: publica el cambio cuando el caso de uso
 * terminó bien. Si falla no se avisa, que no cambió nada.
 */
@Injectable()
export class NotifyClientsInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly changes: BusinessChangesService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const topic = this.reflector.getAllAndOverride<
      BusinessChangeTopic | undefined
    >(NOTIFY_CLIENTS_KEY, [context.getHandler(), context.getClass()]);

    if (!topic) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    return next.handle().pipe(
      tap(() => {
        const businessId = request.actor?.businessId;

        if (businessId) {
          this.changes.publish(businessId, topic);
        }
      }),
    );
  }
}
