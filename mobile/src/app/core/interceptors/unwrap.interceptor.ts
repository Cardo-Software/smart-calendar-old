import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

/** Envoltorio con el que el backend responde a todo lo que sale bien. */
interface SuccessEnvelope {
  data: unknown;
  meta: Record<string, unknown>;
}

function isSuccessEnvelope(body: unknown): body is SuccessEnvelope {
  return (
    typeof body === 'object' && body !== null && 'data' in body && 'meta' in body
  );
}

/**
 * El más pegado a la petición real: quita el {data, meta} para que el resto
 * de la app trabaje con el dato tal cual y no sepa que el envelope existe.
 */
export const unwrapInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    map((event) =>
      event instanceof HttpResponse && isSuccessEnvelope(event.body)
        ? event.clone({ body: event.body.data })
        : event,
    ),
  );
