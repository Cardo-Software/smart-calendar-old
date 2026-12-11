import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';

import type { ErrorEnvelope } from '../envelope';
import { ServerException } from '../exceptions';

/**
 * Serializa una ServerException al envelope de error con su propio status.
 *
 * Se registra DESPUÉS de UnknownExceptionFilter para que Nest lo evalúe
 * primero (el último filtro registrado gana).
 */
@Catch(ServerException)
export class ServerExceptionFilter implements ExceptionFilter<ServerException> {
  private readonly logger = new Logger(ServerExceptionFilter.name);

  catch(exception: ServerException, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();

    const envelope: ErrorEnvelope = {
      type: exception.type,
      action: exception.action,
      code: exception.code,
      message: exception.message,
      parameters: exception.parameters,
    };

    if (exception.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} -> ${exception.code} [${request.id}]`,
        exception.stack,
      );
    } else {
      this.logger.warn(
        `${request.method} ${request.url} -> ${exception.status} ${exception.code}`,
      );
    }

    void reply.status(exception.status).send(envelope);
  }
}
