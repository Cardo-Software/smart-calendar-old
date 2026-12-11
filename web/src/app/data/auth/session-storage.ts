import type { AuthSession } from '../../core/domain/auth/auth.models';

const KEY = 'smartcalendar.session';

type StoredSession = Pick<AuthSession, 'accessToken' | 'refreshToken' | 'user' | 'business'>;

/**
 * Persistencia de la sesión en sessionStorage, nunca localStorage: la sesión
 * no debe sobrevivir a un cierre de pestaña. Toda lectura va protegida: en
 * privado o con el almacenamiento bloqueado, la app arranca sin sesión.
 */
export function readSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);

    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function writeSession(session: StoredSession | null): void {
  try {
    if (session) {
      sessionStorage.setItem(KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(KEY);
    }
  } catch {
    // Sin almacenamiento la sesión vive sólo en memoria.
  }
}
