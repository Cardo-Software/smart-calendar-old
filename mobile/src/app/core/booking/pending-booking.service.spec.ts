import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { today } from '../../shared/utils/calendar-day';
import { PendingBookingService } from './pending-booking.service';

const STORAGE_KEY = 'sc.pendingBooking';

describe('PendingBookingService', () => {
  const draft = {
    slug: 'estetica-luz',
    barberId: 'b1',
    serviceId: 's1',
    date: today(),
    startTime: '10:00',
  };

  /**
   * El servicio se pide dentro de cada prueba y no en el `beforeEach`: al
   * construirlo arrastra a la sesión, que lee el usuario guardado una sola
   * vez. Las pruebas que necesitan sesión la dejan puesta antes.
   */
  function create(): PendingBookingService {
    return TestBed.inject(PendingBookingService);
  }

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('no hay nada que retomar en una app recién abierta', () => {
    const service = create();

    expect(service.has()).toBe(false);
    expect(service.takeAndClear('estetica-luz')).toBeNull();
  });

  it('guarda y devuelve el borrador una sola vez', () => {
    const service = create();

    service.save(draft);

    expect(service.has()).toBe(true);
    expect(service.takeAndClear('estetica-luz')).toEqual(draft);
    expect(service.has()).toBe(false);
  });

  it('no retoma en un negocio el borrador de otro', () => {
    const service = create();

    service.save(draft);

    expect(service.takeAndClear('otro-negocio')).toBeNull();
    expect(service.has()).toBe(false);
  });

  it('lo guarda donde sobrevive a cerrar la app', () => {
    create().save(draft);

    // En localStorage: crear la cuenta puede llevarse al usuario fuera de la
    // app, y el borrador tiene que seguir ahí cuando vuelva.
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')).toEqual(
      draft,
    );
  });

  it('descarta un borrador cuyo día ya pasó', () => {
    const service = create();

    service.save({ ...draft, date: '2020-01-01' });

    expect(service.has()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('descarta lo que no tenga la forma de un borrador', () => {
    localStorage.setItem(STORAGE_KEY, '{"barberId":"b1"}');

    expect(create().has()).toBe(false);
  });

  it('descarta un guardado ilegible sin reventar', () => {
    localStorage.setItem(STORAGE_KEY, 'esto no es JSON');

    expect(create().takeAndClear('estetica-luz')).toBeNull();
  });

  /** Un cliente del negocio del borrador, recién entrado. */
  function signInClient(slug = 'estetica-luz'): void {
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
        id: 'b1',
        slug,
        name: 'Estética Luz',
        type: 'SALON',
        timezone: 'America/Mexico_City',
      }),
    );
  }

  it('sin nada a medias, entrar lleva a las pestañas de su negocio', () => {
    signInClient();

    expect(create().nextUrlAfterAuth()).toBe('/n/estetica-luz/tabs');
  });

  it('con una reserva a medias, entrar lleva a la reserva', () => {
    signInClient();
    const service = create();

    service.save(draft);

    expect(service.nextUrlAfterAuth()).toBe('/n/estetica-luz/tabs/reservar');
  });

  it('sin nada a medias, vuelve a la pantalla que pidió entrar', () => {
    signInClient();

    expect(
      create().nextUrlAfterAuth('/n/estetica-luz/tabs/citas'),
    ).toBe('/n/estetica-luz/tabs/citas');
  });

  it('la reserva a medias manda sobre la pantalla a la que iba', () => {
    signInClient();
    const service = create();

    service.save(draft);

    expect(service.nextUrlAfterAuth('/n/estetica-luz/tabs/citas')).toBe(
      '/n/estetica-luz/tabs/reservar',
    );
  });

  it('no vuelve a pantallas de otro negocio ni fuera de sus pestañas', () => {
    signInClient();
    const service = create();

    expect(service.nextUrlAfterAuth('/n/otro-negocio/tabs/citas')).toBe(
      '/n/estetica-luz/tabs',
    );
    expect(service.nextUrlAfterAuth('/admin/agenda')).toBe(
      '/n/estetica-luz/tabs',
    );
  });

  it('una reserva a medias de otro negocio no desvía la entrada', () => {
    signInClient('otro-negocio');
    const service = create();

    service.save(draft);

    expect(service.nextUrlAfterAuth()).toBe('/n/otro-negocio/tabs');
  });

  it('quien atiende el local va a su panel: no reserva para sí mismo', () => {
    localStorage.setItem('sc.accessToken', 'token');
    localStorage.setItem(
      'sc.user',
      JSON.stringify({
        id: 'a1',
        kind: 'ACCOUNT',
        role: 'OWNER',
        name: 'Jefa',
        email: 'jefa@ejemplo.com',
      }),
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));

    expect(create().nextUrlAfterAuth()).toBe('/admin');
  });
});
