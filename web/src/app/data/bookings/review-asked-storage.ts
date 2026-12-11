const KEY = 'smartcalendar.reviewAsked';

/** Cuántas reservas se recuerdan; de sobra para no repetir la pregunta. */
const REMEMBERED = 20;

/**
 * Reservas por las que ya se pidió reseña. Va en localStorage y no en
 * sessionStorage: si no sobreviviera a la pestaña, el anuncio volvería a
 * salir en cada visita y el cliente acabaría harto de la misma cita.
 */
export function readAskedReviews(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberAskedReview(bookingId: string): void {
  try {
    const kept = [bookingId, ...readAskedReviews().filter((id) => id !== bookingId)];

    localStorage.setItem(KEY, JSON.stringify(kept.slice(0, REMEMBERED)));
  } catch {
    // Sin almacenamiento el anuncio podrá repetirse, que es el mal menor.
  }
}
