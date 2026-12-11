import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { catchError, throwError } from 'rxjs';

import { normalizeApiError, type ApiError } from '../../../common/api-error';
import { errorMessage } from '../../../common/labels';
import { ERROR_MODE } from '../http-context.tokens';

/** Un mismo error (status:code) no se anuncia dos veces seguidas. */
let lastToast: { key: string; at: number } | null = null;
const TOAST_DEDUPE_MS = 3000;

function shouldToast(error: ApiError): boolean {
  // 401 lo gestiona unauthorizedInterceptor; 4xx de negocio los pinta la
  // pantalla que hizo la llamada.
  return error.status === 0 || error.status === 403 || error.status >= 500;
}

/**
 * El más externo de la cadena: normaliza cualquier fallo a ApiError, aplica
 * la política de toasts según ERROR_MODE y SIEMPRE relanza.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const messages = inject(MessageService);
  const mode = req.context.get(ERROR_MODE);

  return next(req).pipe(
    catchError((raw: unknown) => {
      const error = normalizeApiError(raw);

      if (mode === 'global' && shouldToast(error)) {
        const key = `${error.status}:${error.code}`;
        const now = Date.now();

        if (!lastToast || lastToast.key !== key || now - lastToast.at > TOAST_DEDUPE_MS) {
          lastToast = { key, at: now };
          messages.add({
            severity: 'error',
            summary: 'Algo salió mal',
            detail: errorMessage(error),
            life: 5000,
          });
        }
      }

      return throwError(() => error);
    }),
  );
};
