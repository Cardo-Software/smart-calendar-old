import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import type { Booking } from '../../api/bookings.types';
import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../services/business-context.service';
import {
  RATED_KEY,
  ReviewPromptService,
  bookingDueForReview,
} from './review-prompt.service';

/** Ahora, en la hora del teléfono: 15 de septiembre a las 13:00. */
const NOW = new Date('2026-09-15T13:00');

function visit(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'a1',
    status: 'CONFIRMED',
    date: '2026-09-15',
    startTime: '11:00',
    endTime: '12:00',
    partySize: null,
    notes: null,
    client: { id: 'c1', name: 'Ana', phone: '+525512345678', email: null },
    resource: { id: 'r1', name: 'Alan', kind: 'STAFF' },
    service: { id: 's1', name: 'Corte', durationMinutes: 60, price: 150 },
    reminderSentAt: null,
    ...overrides,
  };
}

describe('bookingDueForReview', () => {
  const due = (bookings: Booking[], skip: string[] = []) =>
    bookingDueForReview(bookings, { now: NOW, skip });

  it('pregunta por una visita que terminó hace más de 5 minutos', () => {
    expect(due([visit()])?.id).toBe('a1');
  });

  it('todavía no, si acaba de terminar', () => {
    expect(due([visit({ endTime: '12:57' })])).toBeNull();
  });

  it('ya no, pasada una semana', () => {
    expect(due([visit({ date: '2026-09-07' })])).toBeNull();
  });

  it('sólo visitas atendidas: ni canceladas ni sin asistencia', () => {
    expect(due([visit({ status: 'CANCELLED' })])).toBeNull();
    expect(due([visit({ status: 'NO_SHOW' })])).toBeNull();
    expect(due([visit({ status: 'COMPLETED' })])?.id).toBe('a1');
  });

  it('la más reciente, y nunca una ya preguntada o calificada', () => {
    const older = visit({ id: 'a0', date: '2026-09-14' });

    expect(due([older, visit()])?.id).toBe('a1');
    expect(due([older, visit()], ['a1'])?.id).toBe('a0');
  });
});

describe('ReviewPromptService', () => {
  let http: HttpTestingController;

  /** Un cliente de Estética Luz, mirando su negocio. */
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

  function create(): ReviewPromptService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(BusinessContextService).enter('estetica-luz');

    return TestBed.inject(ReviewPromptService);
  }

  /** Sus visitas pasadas: una que terminó hace una hora. */
  function flushPast(bookings: Booking[]): void {
    const request = http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
    );

    expect(request.request.params.get('scope')).toBe('past');
    request.flush(bookings);
  }

  const lastHour = (): Booking => {
    const ended = new Date(Date.now() - 60 * 60_000);
    const pad = (value: number) => String(value).padStart(2, '0');

    return visit({
      date: `${ended.getFullYear()}-${pad(ended.getMonth() + 1)}-${pad(ended.getDate())}`,
      startTime: '00:00',
      endTime: `${pad(ended.getHours())}:${pad(ended.getMinutes())}`,
    });
  };

  beforeEach(() => localStorage.clear());

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('sin un cliente de este negocio no pregunta nada', () => {
    const service = create();

    service.check();

    expect(service.booking()).toBeNull();
  });

  it('busca la visita una sola vez por sesión', () => {
    signInClient();
    const service = create();

    service.check();
    flushPast([lastHour()]);
    service.check();

    expect(service.booking()?.id).toBe('a1');
  });

  it('al cerrarla no vuelve a preguntar por esa visita', () => {
    signInClient();
    const service = create();

    service.check();
    flushPast([lastHour()]);
    service.dismiss();

    expect(service.booking()).toBeNull();
    expect(JSON.parse(localStorage.getItem('sc.reviewAsked') ?? '[]')).toEqual([
      'a1',
    ]);
  });

  it('se salta la visita que ya calificó con estrellas en sus citas', () => {
    signInClient();
    localStorage.setItem(RATED_KEY, JSON.stringify(['a1']));
    const service = create();

    service.check();
    flushPast([lastHour()]);

    expect(service.booking()).toBeNull();
  });
});
