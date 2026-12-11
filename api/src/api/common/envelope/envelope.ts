import type { ErrorAction, ErrorCode, ErrorType } from '../exceptions';

/** Paginación tal como viaja en `meta.pagination`. */
export interface PaginationMeta {
  total: number;
  limit: number;
  offset: number;
}

/** Metadatos de toda respuesta exitosa. */
export interface ResponseMeta {
  timestamp: string;
  requestId: string;
  pagination?: PaginationMeta;
  [key: string]: unknown;
}

/** Forma de toda respuesta exitosa. */
export interface SuccessEnvelope<T> {
  data: T;
  meta: ResponseMeta;
}

/** Forma de toda respuesta de error. */
export interface ErrorEnvelope {
  type: ErrorType;
  action: ErrorAction;
  code: ErrorCode;
  message: string;
  parameters: Record<string, unknown>;
}

/**
 * Lista paginada. El caso de uso la devuelve pelada y el interceptor la
 * baja a `data: items` + `meta.pagination`, sin que el controlador construya
 * el envelope a mano.
 *
 * @example
 * return new Paginated(rows, { total, limit, offset });
 */
export class Paginated<T> {
  constructor(
    readonly items: readonly T[],
    readonly pagination: PaginationMeta,
  ) {}
}

/**
 * Cualquier otro metadato que un caso de uso quiera adjuntar (p. ej. un
 * aviso no bloqueante) sin conocer la capa HTTP.
 */
export class WithMeta<T> {
  constructor(
    readonly data: T,
    readonly meta: Record<string, unknown> = {},
  ) {}
}
