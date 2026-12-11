/**
 * Red de seguridad del alcance del asistente. El prompt ya le dice que sólo
 * hable del diseño del local; esto atrapa lo que se le escape y que nunca
 * tiene sentido en este chat: código. Un plano no se explica con código, así
 * que una respuesta con código es una petición fuera de tema que contestó.
 */

/** Un bloque de código de markdown (el asistente escribe en texto plano). */
const FENCE = /```|~~~/;

/** Una línea que empieza como código en los lenguajes más comunes. */
const CODE_LINE =
  /^\s*(def \w+\(|class \w+[:(\s{]|import \w|from [\w.]+ import |function \w*\(|(const|let|var) \w+ *=|public (static )?\w|#include|print\(|console\.log\(|return\b.*;?$|if __name__|SELECT .+ FROM )/m;

/** Líneas que terminan como código: llaves o punto y coma. */
const CODE_ENDINGS = /[{};]\s*$/gm;

/** Si el texto trae código (y por eso no es una respuesta sobre el local). */
export function looksLikeCode(text: string): boolean {
  if (FENCE.test(text) || CODE_LINE.test(text)) return true;

  return (text.match(CODE_ENDINGS)?.length ?? 0) >= 3;
}
