import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { PublicBusinessApi } from '../../api/public-business.api';
import type { BusinessChangeTopic } from '../../api/public-business.types';
import { BusinessContextService } from './business-context.service';
import { LiveUpdatesService } from './live-updates.service';

describe('LiveUpdatesService', () => {
  let server: Subject<BusinessChangeTopic>;
  let connections: string[];
  let service: LiveUpdatesService;

  /** Lo que la sesión guardada dice al arrancar se lee al crear el servicio. */
  function configure(): void {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: PublicBusinessApi,
          useValue: {
            changes: (slug: string) => {
              connections.push(slug);
              return server;
            },
          },
        },
      ],
    });

    service = TestBed.inject(LiveUpdatesService);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    server = new Subject<BusinessChangeTopic>();
    connections = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  describe('en las pantallas del cliente', () => {
    beforeEach(() => {
      configure();
      TestBed.inject(BusinessContextService).enter('estetica-luz');
    });

    it('sólo avisa de los temas que la pantalla escucha', () => {
      const seen = vi.fn();

      service.changes('bookings').subscribe(seen);
      server.next('profile');
      vi.advanceTimersByTime(1000);

      expect(seen).not.toHaveBeenCalled();

      server.next('bookings');
      vi.advanceTimersByTime(1000);

      expect(seen).toHaveBeenCalledTimes(1);
    });

    it('una ráfaga de cambios refresca una sola vez', () => {
      const seen = vi.fn();

      service.changes('resources', 'services').subscribe(seen);
      server.next('resources');
      server.next('services');
      server.next('resources');
      vi.advanceTimersByTime(1000);

      expect(seen).toHaveBeenCalledTimes(1);
    });

    it('todas las pantallas comparten la misma conexión', () => {
      service.changes('profile').subscribe();
      service.changes('bookings').subscribe();

      expect(connections).toEqual(['estetica-luz']);
    });
  });

  describe('en el panel', () => {
    beforeEach(() => {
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
      localStorage.setItem(
        'sc.business',
        JSON.stringify({
          id: 'b2',
          slug: 'la-trattoria',
          name: 'La Trattoria',
          type: 'RESTAURANT',
          timezone: 'America/Mexico_City',
        }),
      );
      configure();
    });

    it('escucha el negocio de la sesión sin estar mirando ninguno', () => {
      const seen = vi.fn();

      service.panelChanges('bookings').subscribe(seen);
      server.next('bookings');
      vi.advanceTimersByTime(1000);

      expect(connections).toEqual(['la-trattoria']);
      expect(seen).toHaveBeenCalledTimes(1);
    });

    it('comparte la conexión con la vista de cliente del mismo negocio', () => {
      TestBed.inject(BusinessContextService).enterPreview('la-trattoria');

      service.panelChanges('bookings').subscribe();
      service.changes('bookings').subscribe();

      expect(connections).toEqual(['la-trattoria']);
    });
  });
});
