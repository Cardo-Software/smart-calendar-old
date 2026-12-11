import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

/** Forma que envuelve toda respuesta exitosa del backend. */
interface SuccessEnvelope {
  data: unknown;
  meta: Record<string, unknown>;
}

function isSuccessEnvelope(body: unknown): body is SuccessEnvelope {
  return (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    'meta' in body
  );
}

/**
 * El más cercano a la petición HTTP real: desenvuelve {data, meta} para que
 * el resto de la app trabaje con el dato tal cual, sin conocer el envelope.
 */
export const unwrapInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    map((event) => {
      if (event instanceof HttpResponse && isSuccessEnvelope(event.body)) {
        return event.clone({ body: event.body.data });
      }

      return event;
    }),
  );
};
