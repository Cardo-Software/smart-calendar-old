import { Injectable } from '@angular/core';

import type { AuthSession } from '../../api/auth.api';

const ACCESS_TOKEN_KEY = 'auth.accessToken';
const REFRESH_TOKEN_KEY = 'auth.refreshToken';
const USER_KEY = 'auth.user';

/**
 * Persistencia de la sesión en sessionStorage, nunca localStorage: la sesión
 * no debe sobrevivir a un cierre de pestaña/navegador.
 */
@Injectable({ providedIn: 'root' })
export class SessionStorageService {
  saveSession(session: AuthSession): void {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken);
    sessionStorage.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(session.user));
  }

  getAccessToken(): string | null {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY);
  }

  getUser(): AuthSession['user'] | null {
    const raw = sessionStorage.getItem(USER_KEY);

    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as AuthSession['user'];
    } catch {
      // sessionStorage corrupto o manipulado a mano: se trata como ausente.
      return null;
    }
  }

  clear(): void {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  }
}
