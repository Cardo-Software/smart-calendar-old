import {
  HttpParams,
  HttpRequest,
  provideHttpClient,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import type { Booking } from '../../api/bookings.types';
import type { MyProfile } from '../../api/profile.types';
import type { PublicBusiness } from '../../api/public-business.types';
import { environment } from '../../../environments/environment';
import { shiftCalendarDay, today } from '../../shared/utils/calendar-day';
import { BusinessContextService } from './business-context.service';
import {
  ClientPreviewSandbox,
  type SandboxReply,
} from './client-preview-sandbox.service';

const SLUG = 'estetica-luz';
const ME_URL = `${environment.apiUrl}/me`;

describe('ClientPreviewSandbox', () => {
  let sandbox: ClientPreviewSandbox;
  let http: HttpTestingController;

  const shopWindow: PublicBusiness = {
    id: 'n1',
    slug: SLUG,
    name: 'Estética Luz',
    type: 'SALON',
    timezone: 'America/Mexico_City',
    address: null,
    phone: null,
    photo: null,
    headline: null,
    description: null,
    googleReviewUrl: null,
    hasFloorPlan: false,
    resources: [
      {
        id: 'b1',
        name: 'Ana López',
        kind: 'STAFF',
        description: null,
        photo: null,
        capacity: null,
        zone: null,
        serviceIds: ['s1'],
      },
    ],
    services: [
      { id: 's1', name: 'Corte clásico', durationMinutes: 30, price: 150 },
    ],
  };

  /** Lanza la petición y devuelve lo que respondió la vista. */
  function send(request: HttpRequest<unknown>): SandboxReply | undefined {
    let reply: SandboxReply | undefined;

    sandbox.handle(request).subscribe((value) => (reply = value));

    return reply;
  }

  function list(scope: 'upcoming' | 'past'): Booking[] {
    return send(
      new HttpRequest('GET', `${ME_URL}/bookings`, {
        params: new HttpParams().set('scope', scope),
      }),
    )?.body as Booking[];
  }

  /** La primera petición arma la vista con el escaparate del negocio. */
  function open(business: PublicBusiness = shopWindow): Booking[] {
    let upcoming: Booking[] = [];

    sandbox
      .handle(
        new HttpRequest('GET', `${ME_URL}/bookings`, {
          params: new HttpParams().set('scope', 'upcoming'),
        }),
      )
      .subscribe((reply) => (upcoming = reply.body as Booking[]));
    http.expectOne(`${environment.apiUrl}/public/${SLUG}`).flush(business);

    return upcoming;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    TestBed.inject(BusinessContextService).enterPreview(SLUG);
    sandbox = TestBed.inject(ClientPreviewSandbox);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sólo responde lo del cliente con sesión', () => {
    expect(sandbox.answers(ME_URL)).toBe(true);
    expect(sandbox.answers(`${ME_URL}/bookings`)).toBe(true);
    expect(sandbox.answers(`${environment.apiUrl}/public/${SLUG}`)).toBe(false);
    expect(sandbox.answers(`${environment.apiUrl}/meetings`)).toBe(false);
  });

  it('arma las citas de ejemplo con quien atiende de verdad', () => {
    const upcoming = open();

    expect(upcoming.map((booking) => booking.status)).toEqual([
      'PENDING',
      'CONFIRMED',
    ]);
    expect(upcoming[0].resource.name).toBe('Ana López');
    expect(upcoming[0].service.name).toBe('Corte clásico');
    expect(upcoming[0].endTime).toBe('10:30');
    // Una ya pasada, para enseñar cómo se pide la reseña.
    expect(list('past')).toHaveLength(1);
  });

  it('un negocio sin nadie que ofrezca nada no tiene citas', () => {
    expect(open({ ...shopWindow, resources: [] })).toEqual([]);
  });

  it('reservar la añade a sus citas sin que salga del teléfono', () => {
    open();
    const date = shiftCalendarDay(today(), 2);

    const reply = send(
      new HttpRequest('POST', `${ME_URL}/bookings`, {
        resourceId: 'b1',
        serviceId: 's1',
        date,
        startTime: '12:00',
      }),
    );

    expect(reply?.body).toEqual(
      expect.objectContaining({ status: 'PENDING', date, startTime: '12:00' }),
    );
    expect(reply?.notice).toBe('Es una cita de ejemplo: no llega a tu agenda.');
    expect(list('upcoming')).toHaveLength(3);
  });

  it('cancelar cambia la cita y lo cuenta', () => {
    const [first] = open();

    const reply = send(
      new HttpRequest('PATCH', `${ME_URL}/bookings/${first.id}/cancel`, {}),
    );

    expect((reply?.body as Booking).status).toBe('CANCELLED');
    expect(reply?.notice).not.toBeNull();
    expect(list('upcoming')[0].status).toBe('CANCELLED');
    // La que tenía la pantalla no se toca: le llega una nueva.
    expect(first.status).toBe('PENDING');
  });

  it('el perfil cambia el nombre del cliente de ejemplo', () => {
    open();

    send(new HttpRequest('PATCH', ME_URL, { name: 'Marta Ruiz' }));

    expect(sandbox.profile().name).toBe('Marta Ruiz');
    expect((send(new HttpRequest('GET', ME_URL))?.body as MyProfile).name).toBe(
      'Marta Ruiz',
    );
  });

  it('al salir de la vista se olvida lo hecho', () => {
    open();
    send(new HttpRequest('PATCH', ME_URL, { name: 'Marta Ruiz' }));

    sandbox.reset();

    expect(sandbox.profile().name).toBe('Cliente de ejemplo');
    // La siguiente vista vuelve a armarse con el escaparate.
    open();
  });
});
