import { Injectable } from '@angular/core';

/**
 * Almacenamiento local, envuelto para que nadie más toque localStorage.
 *
 * Es síncrono a propósito: el interceptor de auth necesita el token en el
 * momento de construir la petición, y una API asíncrona obligaría a esperar
 * en cada llamada. En el WebView de Capacitor localStorage persiste entre
 * arranques igual que en el navegador.
 *
 * Cualquier acceso puede lanzar (modo privado, almacenamiento bloqueado), así
 * que todo va envuelto: sin datos guardados la app arranca sin sesión, que es
 * un estado válido.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Sin persistencia la sesión dura lo que dure el proceso. No es motivo
      // para romper la pantalla que estaba guardando.
    }
  }

  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Igual que en set: nada que hacer si el almacenamiento no responde.
    }
  }
}
