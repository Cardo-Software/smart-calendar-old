import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { BusinessContextService } from './business-context.service';
import { VerticalThemeService } from './vertical-theme.service';

@Component({ template: '' })
class BlankPage {}

describe('VerticalThemeService', () => {
  const root = document.documentElement;

  function signInAsOwnerOf(type: string): void {
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({ id: 'u1', kind: 'ACCOUNT', role: 'OWNER', name: 'Luz' }),
    );
    localStorage.setItem(
      'sc.business',
      JSON.stringify({ id: 'n1', slug: 'mi-negocio', name: 'Mío', type }),
    );
  }

  function setup(): Router {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', component: BlankPage }]),
      ],
    });
    TestBed.inject(VerticalThemeService);

    return TestBed.inject(Router);
  }

  afterEach(() => {
    localStorage.clear();
    delete root.dataset['vertical'];
  });

  it('pinta la página de un negocio con el giro de su escaparate', async () => {
    const router = setup();
    const business = TestBed.inject(BusinessContextService);

    business.enter('spa-luz');
    await router.navigateByUrl('/n/spa-luz');
    TestBed.tick();
    expect(root.dataset['vertical']).toBeUndefined();

    business.remember({ slug: 'spa-luz', type: 'SPA' });
    TestBed.tick();
    expect(root.dataset['vertical']).toBe('SPA');
  });

  it('no se queda con el giro de otro negocio', async () => {
    const router = setup();
    const business = TestBed.inject(BusinessContextService);

    business.enter('spa-luz');
    business.remember({ slug: 'spa-luz', type: 'SPA' });
    business.enter('la-mesa');
    await router.navigateByUrl('/n/la-mesa');
    TestBed.tick();

    expect(root.dataset['vertical']).toBeUndefined();
  });

  it('pinta el panel con el giro de la cuenta que entró', async () => {
    signInAsOwnerOf('RESTAURANT');
    const router = setup();

    await router.navigateByUrl('/admin/inicio');
    TestBed.tick();

    expect(root.dataset['vertical']).toBe('RESTAURANT');
  });

  it('la portada es de Smart Calendar: vuelve al azul', async () => {
    signInAsOwnerOf('RESTAURANT');
    const router = setup();

    await router.navigateByUrl('/admin/inicio');
    TestBed.tick();
    await router.navigateByUrl('/');
    TestBed.tick();

    expect(root.dataset['vertical']).toBeUndefined();
  });
});
