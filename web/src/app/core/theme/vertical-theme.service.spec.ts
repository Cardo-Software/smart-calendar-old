import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import type { AuthSession } from '../domain/auth/auth.models';
import type { BusinessType, PublicBusiness } from '../domain/business/business.models';
import { AuthService } from '../../data/auth/auth.service';
import { AuthStore } from '../../data/auth/auth.store';
import { PublicBusinessService } from '../../data/public/public-business.service';
import { PublicBusinessStore } from '../../data/public/public-business.store';
import { VerticalThemeService } from './vertical-theme.service';

@Component({ template: '' })
class BlankPage {}

const ownerSession = (type: BusinessType): AuthSession => ({
  accessToken: 'access',
  refreshToken: 'refresh',
  expiresIn: 900,
  user: { id: 'acc-1', kind: 'ACCOUNT', role: 'OWNER', name: 'Luz', email: 'luz@x.mx' },
  business: {
    id: 'biz-1',
    slug: 'mi-negocio',
    name: 'Mío',
    type,
    timezone: 'America/Mexico_City',
  },
});

describe('VerticalThemeService', () => {
  const root = document.documentElement;
  let responses: Record<string, Subject<PublicBusiness>>;

  function setup(): Router {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: BlankPage }]),
        { provide: AuthService, useValue: {} },
        {
          provide: PublicBusinessService,
          useValue: {
            get: (slug: string) => (responses[slug] ??= new Subject<PublicBusiness>()),
          },
        },
      ],
    });
    TestBed.inject(VerticalThemeService);

    return TestBed.inject(Router);
  }

  /** El negocio público `slug` llega del API con el giro `type`. */
  function arrive(slug: string, type: BusinessType): void {
    responses[slug].next({ slug, type } as PublicBusiness);
  }

  beforeEach(() => {
    sessionStorage.clear();
    responses = {};
  });

  afterEach(() => {
    delete root.dataset['vertical'];
  });

  it('la portada y el alta quedan en el azul de marca', async () => {
    const router = setup();

    await router.navigateByUrl('/registrar-negocio');
    TestBed.tick();

    expect(root.dataset['vertical']).toBeUndefined();
  });

  it('pinta la página de un negocio con su giro en cuanto llega', async () => {
    const router = setup();
    const store = TestBed.inject(PublicBusinessStore);

    await router.navigateByUrl('/n/spa-luz/mis-reservas');
    store.load('spa-luz');
    TestBed.tick();
    expect(root.dataset['vertical']).toBeUndefined();

    arrive('spa-luz', 'SPA');
    TestBed.tick();
    expect(root.dataset['vertical']).toBe('SPA');
  });

  it('al pasar a otro negocio no se queda con el color del anterior', async () => {
    const router = setup();
    const store = TestBed.inject(PublicBusinessStore);

    await router.navigateByUrl('/n/spa-luz');
    store.load('spa-luz');
    arrive('spa-luz', 'SPA');
    TestBed.tick();

    await router.navigateByUrl('/n/la-mesa');
    TestBed.tick();
    expect(root.dataset['vertical']).toBeUndefined();

    store.load('la-mesa');
    arrive('la-mesa', 'RESTAURANT');
    TestBed.tick();
    expect(root.dataset['vertical']).toBe('RESTAURANT');
  });

  it('pinta el panel con el giro de la cuenta que entró y lo quita al salir', async () => {
    const router = setup();
    TestBed.inject(AuthStore).setSession(ownerSession('BARBERSHOP'));

    await router.navigateByUrl('/admin/inicio');
    TestBed.tick();
    expect(root.dataset['vertical']).toBe('BARBERSHOP');

    await router.navigateByUrl('/');
    TestBed.tick();
    expect(root.dataset['vertical']).toBeUndefined();
  });
});
