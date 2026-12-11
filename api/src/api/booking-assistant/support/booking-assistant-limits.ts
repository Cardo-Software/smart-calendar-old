/** Preguntas al asistente por cliente y por mes (en la zona del negocio). */
export const MONTHLY_ASSISTANT_MESSAGES = 2;

/** Lo más largo que puede escribir el cliente en una pregunta. */
export const MAX_QUESTION_LENGTH = 500;

/** Hasta cuántos días adelante consulta horarios el asistente. */
export const ASSISTANT_DAYS_AHEAD = 60;

/** El mes (`YYYY-MM`) de un día de calendario: el tope cuenta por aquí. */
export function periodOf(day: string): string {
  return day.slice(0, 7);
}
