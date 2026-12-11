/** Envelope de éxito del backend. Sólo lo ven las listas paginadas. */
export interface ServerResponse<T> {
  data: T;
  meta: {
    timestamp: string;
    requestId: string;
    pagination?: { total: number; limit: number; offset: number };
  };
}

/** Lista paginada tal como la consumen las pantallas. */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export function toPage<T>(response: ServerResponse<T[]>): Page<T> {
  const pagination = response.meta.pagination;

  return {
    items: response.data,
    total: pagination?.total ?? response.data.length,
    limit: pagination?.limit ?? response.data.length,
    offset: pagination?.offset ?? 0,
  };
}

/** Quita claves `undefined`/`null`/'' antes de armar query params. */
export function clean(params: object): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value !== undefined && value !== null && value !== '') {
      result[key] = String(value);
    }
  }

  return result;
}
