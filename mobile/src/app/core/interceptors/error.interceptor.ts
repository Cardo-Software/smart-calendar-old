import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { ApiError, isApiError } from '../../api/api-error.types';

/**
 * Última parada antes de que el error llegue a la página. Normaliza cualquier
 * fallo a ApiError, venga del backend o no, para que ninguna pantalla tenga
 * que mirar si lo que recibió es un HttpErrorResponse.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && isApiError(error.error)) {
        return throwError(() => error.error as ApiError);
      }

      // Sin red, CORS o timeout: no hay envelope del backend que leer.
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
