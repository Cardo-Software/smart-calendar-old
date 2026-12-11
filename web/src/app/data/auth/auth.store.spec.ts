import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import type { AuthSession } from '../../core/domain/auth/auth.models';
import { AuthService } from './auth.service';
import { AuthStore } from './auth.store';

const SESSION: AuthSession = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  expiresIn: 900,
  user: { id: 'acc-1', kind: 'ACCOUNT', role: 'OWNER', name: 'Ana', email: 'ana@x.mx' },
  business: {
    id: 'biz-1',
    slug: 'estetica-luz',
    name: 'Estética Luz',
    type: 'SALON',
    timezone: 'America/Mexico_City',
  },
};

describe('AuthStore.logout', () => {
  let logout: ReturnType<typeof vi.fn>;

  function setup(): AuthStore {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { logout } }],
    });
    return TestBed.inject(AuthStore);
  }

  beforeEach(() => {
    sessionStorage.clear();
    logout = vi.fn(() => of(undefined));
  });

  it('revoca la sesión en el servidor con el token de refresco y la borra aquí', () => {
    const store = setup();
    store.setSession(SESSION);

    store.logout();

    expect(logout).toHaveBeenCalledWith('refresh-1');
    expect(store.isAuthenticated()).toBe(false);
    expect(sessionStorage.length).toBe(0);
  });

  it('cierra la sesión local aunque el servidor falle', () => {
    logout = vi.fn(() => throwError(() => new Error('sin red')));
    const store = setup();
    store.setSession(SESSION);

    store.logout();

    expect(store.isAuthenticated()).toBe(false);
  });

  it('sin sesión no llama al servidor', () => {
    const store = setup();

    store.logout();

    expect(logout).not.toHaveBeenCalled();
  });
});
