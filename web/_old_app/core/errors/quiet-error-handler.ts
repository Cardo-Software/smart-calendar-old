import { ErrorHandler, Injectable } from '@angular/core';

/**
 * Avisos del navegador que no son fallos y que ensucian la consola.
 *
 * "ResizeObserver loop completed with undelivered notifications" lo emite el
 * navegador cuando un observador reacomoda su contenido y no le da tiempo a
 * entregar todas las notificaciones en el mismo fotograma. No hay nada roto:
 * lo dispara el widget de reseñas al montarse dentro del diálogo, y ni
 * siquiera es código nuestro. Como `provideBrowserGlobalErrorListeners()`
 * escucha los `error` de window, llegaría aquí envuelto en un ErrorEvent y se
 * vería en rojo como si la aplicación hubiese fallado.
 */
const IGNORED_PATTERNS = [/ResizeObserver loop/i];

/** Recorre `message` y la cadena de `cause` (ahí viaja el ErrorEvent). */
function describe(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;

  for (let depth = 0; current !== null && current !== undefined && depth < 4; depth += 1) {
    if (typeof current === 'string') {
      parts.push(current);
      break;
    }

    if (typeof current !== 'object') {
      break;
    }

    const candidate = current as { message?: unknown; cause?: unknown };
    if (typeof candidate.message === 'string') {
      parts.push(candidate.message);
    }

    current = candidate.cause;
  }

  return parts.join(' | ');
}

@Injectable()
export class QuietErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    const description = describe(error);

    if (IGNORED_PATTERNS.some((pattern) => pattern.test(description))) {
      return;
    }

    super.handleError(error);
  }
}
