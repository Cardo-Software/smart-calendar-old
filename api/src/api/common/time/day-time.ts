/**
 * Conversión entre la hora del día que viaja por la API ("09:00") y los
 * minutos desde medianoche que guarda la base de datos.
 *
 * La API habla en HH:MM porque es lo que muestra y recoge la interfaz; la BD
 * guarda enteros porque el cálculo de disponibilidad es aritmética pura.
 */

export const MINUTES_PER_DAY = 24 * 60;

/** HH:MM en 24 horas, de 00:00 a 23:59. */
export const DAY_TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function parseDayTime(value: string): number {
  const match = DAY_TIME_PATTERN.exec(value);

  if (!match) {
    throw new Error(`Hora inválida: "${value}". Formato esperado HH:MM.`);
  }

  const [hours, minutes] = value.split(':');

  return Number(hours) * 60 + Number(minutes);
}

export function formatDayTime(minutesFromMidnight: number): string {
  if (
    !Number.isInteger(minutesFromMidnight) ||
    minutesFromMidnight < 0 ||
    minutesFromMidnight >= MINUTES_PER_DAY
  ) {
    throw new Error(
      `Minutos fuera de rango: ${minutesFromMidnight}. Se esperaba 0..1439.`,
    );
  }

  const hours = Math.floor(minutesFromMidnight / 60);
  const minutes = minutesFromMidnight % 60;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
