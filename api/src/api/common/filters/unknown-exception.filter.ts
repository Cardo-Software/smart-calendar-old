import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { QueryFailedError } from 'typeorm';

import type { ErrorEnvelope } from '../envelope';
import {
  AuthenticationException,
  AuthorizationException,
  BusinessRuleException,
  ErrorCode,
  InternalException,
  RateLimitException,
  ResourceConflictException,
  ResourceNotFoundException,
  ServerException,
  ValidationException,
} from '../exceptions';

/** Códigos de error del driver MySQL que tienen traducción semántica. */
const MYSQL_DUPLICATE_ENTRY = 'ER_DUP_ENTRY';
const MYSQL_FOREIGN_KEY = ['ER_NO_REFERENCED_ROW_2', 'ER_ROW_IS_REFERENCED_2'];
const MYSQL_DATA_TOO_LONG = 'ER_DATA_TOO_LONG';

/**
 * Red de seguridad: cualquier cosa que no sea una ServerException se
 * traduce aquí. Nunca filtra internals al cliente.
 *
 *   1. HttpException de Nest (404 de ruta, 405...) -> se mapea por status.
 *   2. QueryFailedError de TypeORM -> duplicado, FK o longitud.
 *   3. Cualquier otra cosa -> 500 genérico con el requestId para correlar.
 */
@Catch()
export class UnknownExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(UnknownExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();

    const error = this.translate(exception, request.id);
    const envelope: ErrorEnvelope = {
      type: error.type,
      action: error.action,
      code: error.code,
      message: error.message,
      parameters: error.parameters,
    };

    if (error.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} -> ${error.code} [${request.id}]`,
        exception instanceof Error
          ? exception.stack
          : JSON.stringify(exception),
      );
    } else {
      this.logger.warn(
        `${request.method} ${request.url} -> ${error.status} ${error.code}`,
      );
    }

    void reply.status(error.status).send(envelope);
  }

  private translate(exception: unknown, requestId: string): ServerException {
    if (exception instanceof ServerException) {
      return exception;
    }

    if (exception instanceof QueryFailedError) {
      return this.fromDatabase(exception as QueryFailedError<Error>, requestId);
    }

    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    return new InternalException(
      ErrorCode.INTERNAL_ERROR,
      'Ocurrió un error inesperado. Inténtalo de nuevo.',
      { requestId },
    );
  }

  private fromDatabase(
    exception: QueryFailedError<Error>,
    requestId: string,
  ): ServerException {
    const driverCode = (exception.driverError as { code?: string } | undefined)
      ?.code;

    if (driverCode === MYSQL_DUPLICATE_ENTRY) {
      return new ResourceConflictException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'Ya existe un registro con esos datos.',
      );
    }

    if (driverCode && MYSQL_FOREIGN_KEY.includes(driverCode)) {
      return new BusinessRuleException(
        ErrorCode.RELATED_RESOURCE_INVALID,
        'El registro referenciado no existe o está en uso.',
      );
    }

    if (driverCode === MYSQL_DATA_TOO_LONG) {
      return new ValidationException(
        ErrorCode.VALUE_TOO_LONG,
        'Uno de los valores excede la longitud permitida.',
      );
    }

    return new InternalException(
      ErrorCode.DATABASE_ERROR,
      'Ocurrió un error inesperado. Inténtalo de nuevo.',
      { requestId },
    );
  }

  /** Excepciones del propio framework. El código de aplicación no debe
   *  llegar aquí: usa ServerException. */
  private fromHttpException(exception: HttpException): ServerException {
    const status: HttpStatus = exception.getStatus();

    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return new AuthenticationException(
          ErrorCode.UNAUTHENTICATED,
          'Necesitas iniciar sesión para continuar.',
        );

      case HttpStatus.FORBIDDEN:
        return new AuthorizationException(
          ErrorCode.FORBIDDEN,
          'No tienes permiso para realizar esta acción.',
        );

      case HttpStatus.NOT_FOUND:
        return new ResourceNotFoundException(
          ErrorCode.ROUTE_NOT_FOUND,
          'La ruta solicitada no existe.',
        );

      // ThrottlerException de @nestjs/throttler.
      case HttpStatus.TOO_MANY_REQUESTS:
        return new RateLimitException(
          ErrorCode.TOO_MANY_REQUESTS,
          'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
        );

      default:
        // Cualquier otro 4xx es culpa de la petición, no del servidor:
        // degradarlo a 500 sería mentir.
        return status < HttpStatus.INTERNAL_SERVER_ERROR
          ? new ValidationException(
              ErrorCode.INVALID_REQUEST,
              'La petición no es válida.',
            )
          : new InternalException(
              ErrorCode.UNHANDLED_HTTP_ERROR,
              'Ocurrió un error inesperado. Inténtalo de nuevo.',
            );
    }
  }
}
