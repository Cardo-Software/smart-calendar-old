import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NavController } from '@ionic/angular/standalone';

import { BusinessContextService } from './business-context.service';
import { ClientPreviewService } from './client-preview.service';

@Component({ template: '' })
class BlankPage {}

describe('ClientPreviewService', () => {
  let service: ClientPreviewService;
  let router: Router;
  let nav: NavController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', component: BlankPage }]),
      ],
    });

    router = TestBed.inject(Router);
    nav = TestBed.inject(NavController);
    service = TestBed.inject(ClientPreviewService);
  });

  it('sale a la pantalla del panel desde la que se entró', async () => {
    await router.navigateByUrl('/admin/negocio?pestana=foto');
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(nav, 'navigateBack').mockResolvedValue(true);

    service.open();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin/vista-cliente');

    service.exit();

    expect(nav.navigateBack).toHaveBeenCalledWith('/admin/negocio');
  });

  it('si no sabe de dónde se entró, sale al inicio del panel', () => {
    vi.spyOn(nav, 'navigateBack').mockResolvedValue(true);

    service.exit();

    expect(nav.navigateBack).toHaveBeenCalledWith('/admin/inicio');
  });

  it('entra y sale como el cliente de ejemplo, nunca como el dueño', () => {
    const context = TestBed.inject(BusinessContextService);
    context.enterPreview('estetica-luz');

    expect(service.user()).toBeNull();

    service.signIn();

    expect(context.isClientHere()).toBe(true);
    expect(service.user()).toEqual(
      expect.objectContaining({ kind: 'CLIENT', name: 'Cliente de ejemplo' }),
    );

    service.signOut();

    expect(context.isClientHere()).toBe(false);
    expect(service.user()).toBeNull();
  });

  it('la cita con la que se entró se retoma una sola vez', () => {
    TestBed.inject(BusinessContextService).enterPreview('estetica-luz');
    const draft = {
      slug: 'estetica-luz',
      barberId: 'b1',
      serviceId: 's1',
      date: '2026-10-01',
      startTime: '10:00',
    };

    service.signIn(draft);

    expect(service.takeDraft()).toEqual(draft);
    expect(service.takeDraft()).toBeNull();
  });

  it('volver a la vista empieza sin sesión', () => {
    const context = TestBed.inject(BusinessContextService);
    context.enterPreview('estetica-luz');
    service.signIn();

    context.enterPreview('estetica-luz');

    expect(service.isSignedIn()).toBe(false);
  });

  it('sólo explica en vez de actuar dentro de la vista de cliente', () => {
    expect(service.intercepts('Aquí se reservaría.')).toBe(false);
    expect(service.notice()).toBeNull();

    TestBed.inject(BusinessContextService).enterPreview('estetica-luz');

    expect(service.intercepts('Aquí se reservaría.')).toBe(true);
    expect(service.notice()).toBe('Aquí se reservaría.');
  });
});
