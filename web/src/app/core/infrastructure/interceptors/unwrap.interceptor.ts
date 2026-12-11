import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { isDevMode } from '@angular/core';
import { map } from 'rxjs';

import { RAW_SERVER_RESPONSE } from '../http-context.tokens';

interface SuccessEnvelope {
  data: unknown;
  meta: Record<string, unknown>;
}

function isSuccessEnvelope(body: unknown): body is SuccessEnvelope {
  return typeof body === 'object' && body !== null && 'data' in body && 'meta' in body;
}

/**
 * El más cercano a la petición real: desenvuelve { data, meta } para que el
 * resto de la app trabaje con el dato tal cual. Con RAW_SERVER_RESPONSE el
 * envelope completo sigue su camino.
 */
export const unwrapInterceptor: HttpInterceptorFn = (req, next) => {
  const keepRaw = req.context.get(RAW_SERVER_RESPONSE);

  return next(req).pipe(
    map((event) => {
      if (!(event instanceof HttpResponse) || keepRaw) {
        return event;
      }

      if (isSuccessEnvelope(event.body)) {
        return event.clone({ body: event.body.data });
      }

      // Contrato roto visible en desarrollo; los assets (traducciones) no
      // llevan envelope y no deben avisar.
      if (isDevMode() && !req.url.includes('/assets/') && event.body !== null) {
        console.warn(`[unwrap] Respuesta sin envelope: ${req.method} ${req.url}`);
      }

      return event;
    }),
  );
};
