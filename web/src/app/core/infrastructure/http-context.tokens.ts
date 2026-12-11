import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Con el flag, `unwrapInterceptor` deja pasar el envelope { data, meta }
 * completo: lo necesitan las listas paginadas para leer `meta.pagination`.
 */
export const RAW_SERVER_RESPONSE = new HttpContextToken<boolean>(() => false);

/**
 * Política de errores por llamada (`errorInterceptor`):
 *   global  — listas/paneles: toast para 403/5xx/red; siempre relanza.
 *   local   — formularios/diálogos: sin toast, el formulario pinta el error.
 *   silent  — cargas en segundo plano: ni toast ni nada.
 */
export type ErrorMode = 'global' | 'local' | 'silent';

export const ERROR_MODE = new HttpContextToken<ErrorMode>(() => 'global');

export function localErrorContext(): HttpContext {
  return new HttpContext().set(ERROR_MODE, 'local');
}

export function silentErrorContext(): HttpContext {
  return new HttpContext().set(ERROR_MODE, 'silent');
}

export function rawResponseContext(): HttpContext {
  return new HttpContext().set(RAW_SERVER_RESPONSE, true);
}
