import type { LoyaltySeen } from '../../core/domain/loyalty/loyalty.models';

const KEY_PREFIX = 'smartcalendar.loyaltySeen.';

/**
 * Lo último que el cliente vio de sus tarjetas. Va en localStorage para que
 * el sello que ganó mientras no estaba se le anuncie al volver, y por
 * cliente para que dos cuentas en el mismo navegador no se pisen.
 */
export function readLoyaltySeen(clientId: string): LoyaltySeen | null {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + clientId);
    const parsed: unknown = raw ? JSON.parse(raw) : null;

    return parsed && typeof parsed === 'object' ? (parsed as LoyaltySeen) : null;
  } catch {
    return null;
  }
}

export function writeLoyaltySeen(clientId: string, seen: LoyaltySeen): void {
  try {
    localStorage.setItem(KEY_PREFIX + clientId, JSON.stringify(seen));
  } catch {
    // Sin almacenamiento el anuncio se pierde o se repite; la tarjeta sigue bien.
  }
}
