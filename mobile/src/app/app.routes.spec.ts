import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { routes } from './app.routes';

describe('rutas de la app', () => {
  /** Navega como lo haría el enlace y devuelve a dónde fue a parar. */
  async function open(url: string) {
    const router = TestBed.inject(Router);

    await router.navigateByUrl(url);

    return router.parseUrl(router.url);
  }

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('el enlace "Mis reservas" de los correos', () => {
    it('sin sesión pide entrar y guarda que iba a sus citas', async () => {
      const tree = await open('/n/estetica-luz/mis-reservas');

      expect(tree.root.children['primary'].toString()).toBe(
        'n/estetica-luz/login',
      );
      expect(tree.queryParams['volver']).toBe('/n/estetica-luz/tabs/citas');
    });

    it('con la sesión del cliente abre sus citas', async () => {
      signInClient();

      const tree = await open('/n/estetica-luz/mis-reservas');

      expect(tree.toString()).toBe('/n/estetica-luz/tabs/citas');
    });
  });

  /** La sesión guardada de un cliente de Estética Luz. */
  function signInClient(): void {
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({
        id: 'c1',
        kind: 'CLIENT',
        role: 'CLIENT',
        name: 'Ana',
        email: null,
      }),
    );
    localStorage.setItem(
      'sc.business',
      JSON.stringify({
        id: 'n1',
        slug: 'estetica-luz',
        name: 'Estética Luz',
        type: 'SALON',
        timezone: 'America/Mexico_City',
      }),
    );
  }
});
