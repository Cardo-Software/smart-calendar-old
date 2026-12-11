import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { ApiError, isApiError } from '../http/api-error';

/**
 * Última parada de la cadena antes de que el error llegue al componente
 * (por orden de respuesta, el más externo). Normaliza cualquier fallo —
 * venga o no del backend— a la forma ApiError, para que el resto de la app
 * nunca tenga que revisar si algo es un HttpErrorResponse.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && isApiError(error.error)) {
        return throwError(() => error.error as ApiError);
      }

      // Sin conexión, CORS, timeout: no hay envelope del backend que leer.
      const fallback: ApiError = {
        type: 'INTERNAL',
        action: 'RETRY',
        code: 'NETWORK_ERROR',
        message: 'No se pudo conectar con el servidor. Verifica tu conexión.',
        parameters: {},
      };

      return throwError(() => fallback);
    }),
  );
};
