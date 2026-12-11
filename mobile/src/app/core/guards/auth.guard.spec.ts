import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';

import { BusinessContextService } from '../services/business-context.service';
import {
  adminGuard,
  businessGuard,
  businessGuestGuard,
  clientGuard,
  clientPreviewGuard,
  guestGuard,
} from './auth.guard';

describe('guards', () => {
  const state = {} as RouterStateSnapshot;

  function sessionOf(kind: 'ACCOUNT' | 'CLIENT', slug: string): void {
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({
        id: 'u1',
        kind,
        role: kind === 'ACCOUNT' ? 'OWNER' : 'CLIENT',
        name: 'Luz',
        email: null,
      }),
    );
    localStorage.setItem(
      'sc.business',
      JSON.stringify({
        id: 'n1',
        slug,
        name: 'Estética Luz',
        type: 'SALON',
        timezone: 'America/Mexico_City',
      }),
    );
  }

  /** Corre un guard y devuelve `true` o la URL a la que redirige. */
  function run(
    guard: typeof guestGuard,
    route = {} as ActivatedRouteSnapshot,
    target = state,
  ): true | string {
    const result = TestBed.runInInjectionContext(() => guard(route, target));

    return result instanceof UrlTree
      ? TestBed.inject(Router).serializeUrl(result)
      : (result as true);
  }

  /** Entra en `/n/:slug` como lo haría el router. */
  function enter(slug: string): void {
    const route = {
      paramMap: convertToParamMap({ slug }),
    } as ActivatedRouteSnapshot;

    expect(run(businessGuard, route)).toBe(true);
  }

  beforeEach(() => {
    localStorage.clear();
  });

  function setup(): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
  }

  afterEach(() => {
    localStorage.clear();
  });

  describe('sin sesión', () => {
    beforeEach(setup);

    it('la portada y el alta están abiertas', () => {
      expect(run(guestGuard)).toBe(true);
    });

    it('el panel manda a entrar', () => {
      expect(run(adminGuard)).toBe('/login');
    });

    it('la página de un negocio es pública y apunta de qué negocio es', () => {
      enter('estetica-luz');

      expect(TestBed.inject(BusinessContextService).slug()).toBe(
        'estetica-luz',
      );
      expect(run(businessGuestGuard)).toBe(true);
    });

    it('las pestañas del cliente mandan al login de ese negocio', () => {
      enter('estetica-luz');

      expect(run(clientGuard)).toBe('/n/estetica-luz/login');
    });

    it('el login se queda con a dónde iba, para volver al entrar', () => {
      enter('estetica-luz');
      const target = {
        url: '/n/estetica-luz/tabs/citas',
      } as RouterStateSnapshot;

      const result = run(clientGuard, undefined, target);
      const tree = TestBed.inject(Router).parseUrl(result as string);

      expect(tree.root.children['primary'].toString()).toBe(
        'n/estetica-luz/login',
      );
      expect(tree.queryParams['volver']).toBe(
        '/n/estetica-luz/tabs/citas',
      );
    });
  });

  describe('con la sesión del dueño', () => {
    beforeEach(() => {
      sessionOf('ACCOUNT', 'estetica-luz');
      setup();
    });

    it('la portada lo lleva a su panel', () => {
      expect(run(guestGuard)).toBe('/admin');
    });

    it('entra al panel', () => {
      expect(run(adminGuard)).toBe(true);
    });

    it('puede ver su propia página como la ve un cliente', () => {
      enter('estetica-luz');

      expect(run(businessGuestGuard)).toBe(true);
    });

    it('la vista de cliente enseña su negocio sin sacarlo del panel', () => {
      const context = TestBed.inject(BusinessContextService);

      expect(run(clientPreviewGuard)).toBe(true);
      expect(context.slug()).toBe('estetica-luz');
      expect(context.isPreview()).toBe(true);
      expect(context.url('reservar')).toBe('/admin/vista-cliente/reservar');
    });

    it('en la vista, las pestañas del cliente piden la sesión de ejemplo', () => {
      const context = TestBed.inject(BusinessContextService);
      expect(run(clientPreviewGuard)).toBe(true);

      // Sin ella, al escaparate de la vista: ahí no hay pantalla de entrar.
      expect(run(clientGuard)).toBe('/admin/vista-cliente');

      context.setPreviewSignedIn(true);

      expect(run(clientGuard)).toBe(true);
      expect(run(businessGuestGuard)).toBe('/admin/vista-cliente/tabs');
    });

    it('al volver a la página pública deja la vista de cliente', () => {
      expect(run(clientPreviewGuard)).toBe(true);
      enter('estetica-luz');

      const context = TestBed.inject(BusinessContextService);

      expect(context.isPreview()).toBe(false);
      expect(context.url('reservar')).toBe('/n/estetica-luz/reservar');
    });
  });

  describe('con la sesión de un cliente', () => {
    beforeEach(() => {
      sessionOf('CLIENT', 'estetica-luz');
      setup();
    });

    it('la portada lo lleva a las pestañas de su negocio', () => {
      expect(run(guestGuard)).toBe('/n/estetica-luz/tabs');
    });

    it('el panel no es para él', () => {
      expect(run(adminGuard)).toBe('/n/estetica-luz/tabs');
    });

    it('en su negocio salta el escaparate y va a sus pestañas', () => {
      enter('estetica-luz');

      expect(run(businessGuestGuard)).toBe('/n/estetica-luz/tabs');
      expect(run(clientGuard)).toBe(true);
    });

    it('en otro negocio es un visitante más', () => {
      enter('otro-negocio');

      expect(run(businessGuestGuard)).toBe(true);
      expect(run(clientGuard)).toBe('/n/otro-negocio/login');
    });
  });

  describe('con una sesión guardada sin el slug de su negocio', () => {
    beforeEach(() => {
      sessionOf('CLIENT', '');
      setup();
    });

    it('la descarta y abre la portada en vez de dar vueltas', () => {
      expect(run(guestGuard)).toBe(true);
      expect(localStorage.getItem('sc.accessToken')).toBeNull();
    });
  });
});
