import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { Observable, map } from 'rxjs';

import { Paginated, SuccessEnvelope, WithMeta } from './envelope';
import { IS_RAW_RESPONSE_KEY } from './raw-response.decorator';

/**
 * Envuelve toda respuesta exitosa en { data, meta: { timestamp, requestId,
 * pagination? } }. Los errores no pasan por aquí: los emiten los filtros.
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const isRaw = this.reflector.getAllAndOverride<boolean>(
      IS_RAW_RESPONSE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (isRaw) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();

    return next
      .handle()
      .pipe(map((payload: unknown) => this.wrap(payload, request.id)));
  }

  private wrap(payload: unknown, requestId: string): SuccessEnvelope<unknown> {
    const base = { timestamp: new Date().toISOString(), requestId };

    if (payload instanceof Paginated) {
      return {
        data: payload.items,
        meta: { ...base, pagination: payload.pagination },
      };
    }

    if (payload instanceof WithMeta) {
      return { data: payload.data, meta: { ...base, ...payload.meta } };
    }

    // `undefined` (handler sin return) se normaliza a null para que el
    // cuerpo sea siempre JSON válido.
    return { data: payload ?? null, meta: base };
  }
}
