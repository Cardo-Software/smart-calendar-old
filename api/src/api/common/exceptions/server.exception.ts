import { HttpStatus } from '@nestjs/common';

import type { ErrorCode } from './codes.exception';
import { ErrorAction, ErrorType } from './error-catalog';

/**
 * Única raíz de errores de la aplicación. Ningún caso de uso lanza
 * HttpException directamente: el filtro global traduce estas excepciones al
 * envelope { type, action, code, message, parameters }.
 *
 * `message` es copy para el usuario final, en español.
 * `code` sale del catálogo `ErrorCode` (ADR 0004).
 */
export abstract class ServerException extends Error {
  abstract readonly type: ErrorType;
  abstract readonly action: ErrorAction;
  abstract readonly status: HttpStatus;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly parameters: Readonly<Record<string, unknown>> = {},
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** Entrada mal formada: DTO inválido, parámetro fuera de rango. */
export class ValidationException extends ServerException {
  readonly type = ErrorType.VALIDATION;
  readonly action = ErrorAction.SHOW_MESSAGE;
  readonly status = HttpStatus.BAD_REQUEST;
}

/** Credenciales ausentes, inválidas o token expirado. */
export class AuthenticationException extends ServerException {
  readonly type = ErrorType.AUTHENTICATION;
  readonly action = ErrorAction.REAUTHENTICATE;
  readonly status = HttpStatus.UNAUTHORIZED;
}

/** Autenticado, pero el rol no alcanza para la operación. */
export class AuthorizationException extends ServerException {
  readonly type = ErrorType.AUTHORIZATION;
  readonly action = ErrorAction.NONE;
  readonly status = HttpStatus.FORBIDDEN;
}

/** El recurso solicitado no existe o no pertenece al solicitante. */
export class ResourceNotFoundException extends ServerException {
  readonly type = ErrorType.NOT_FOUND;
  readonly action = ErrorAction.SHOW_MESSAGE;
  readonly status = HttpStatus.NOT_FOUND;
}

/** Choque con el estado actual: duplicado, solape de horario. */
export class ResourceConflictException extends ServerException {
  readonly type = ErrorType.CONFLICT;
  readonly action = ErrorAction.SHOW_MESSAGE;
  readonly status = HttpStatus.CONFLICT;
}

/** La entrada es válida pero una regla de negocio la rechaza. */
export class BusinessRuleException extends ServerException {
  readonly type = ErrorType.BUSINESS_RULE;
  readonly action = ErrorAction.SHOW_MESSAGE;
  readonly status = HttpStatus.UNPROCESSABLE_ENTITY;
}

/** Límite de peticiones superado: el cliente debe esperar y reintentar. */
export class RateLimitException extends ServerException {
  readonly type = ErrorType.RATE_LIMIT;
  readonly action = ErrorAction.RETRY;
  readonly status = HttpStatus.TOO_MANY_REQUESTS;
}

/** Fallo no previsto. Nunca expone el detalle interno al cliente. */
export class InternalException extends ServerException {
  readonly type = ErrorType.INTERNAL;
  readonly action = ErrorAction.RETRY;
  readonly status = HttpStatus.INTERNAL_SERVER_ERROR;
}
