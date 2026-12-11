import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import type { AuthSession } from '../../core/domain/auth/auth.models';
import type { Booking, BookingStatus } from '../../core/domain/bookings/bookings.models';
import { AuthStore } from '../auth/auth.store';
import { MeService } from '../me/me.service';
import { ReviewPromptStore, bookingDueForReview } from './review-prompt.store';

const booking = (
  id: string,
  date: string,
  endTime: string,
  status: BookingStatus = 'CONFIRMED',
): Booking =>
  ({
    id,
    status,
    date,
    startTime: '13:00',
    endTime,
    partySize: null,
    notes: null,
    client: { id: 'cli-1', name: 'Ana', phone: '6690000000', email: null },
    resource: { id: 'res-1', name: 'Ateniuz', kind: 'STAFF' },
    service: { id: 'svc-1', name: 'Corte de cabello', durationMinutes: 60, price: 180 },
    reminderSentAt: null,
  }) as Booking;

/** Una cita de 13:00 a 14:00 del día de hoy en el reloj del negocio. */
const TODAY = '2026-09-28';
const at = (time: string): Date => new Date(`${TODAY}T${time}:00`);

const session = (clientId: string): AuthSession => ({
  accessToken: 'access',
  refreshToken: 'refresh',
  expiresIn: 900,
  user: { id: clientId, kind: 'CLIENT', role: 'CLIENT', name: 'Ana', email: null },
  business: {
    id: 'biz-1',
    slug: 'el-imperio',
    name: 'El imperio del corte',
    type: 'BARBERSHOP',
    timezone: 'America/Mexico_City',
  },
});

describe('bookingDueForReview', () => {
  it('no pregunta mientras la cita acaba de terminar', () => {
    const due = bookingDueForReview([booking('b1', TODAY, '14:00')], {
      now: at('14:04'),
      asked: [],
    });

    expect(due).toBeNull();
  });

  it('pregunta a partir de los cinco minutos de terminada', () => {
    const due = bookingDueForReview([booking('b1', TODAY, '14:00')], {
      now: at('14:05'),
      asked: [],
    });

    expect(due?.id).toBe('b1');
  });

  it('no repite la pregunta de una visita ya preguntada', () => {
    const due = bookingDueForReview([booking('b1', TODAY, '14:00')], {
      now: at('18:00'),
      asked: ['b1'],
    });

    expect(due).toBeNull();
  });

  it('ignora lo cancelado y lo no asistido: no hubo visita que calificar', () => {
    const bookings = [
      booking('b1', TODAY, '14:00', 'CANCELLED'),
      booking('b2', TODAY, '12:00', 'NO_SHOW'),
    ];

    expect(bookingDueForReview(bookings, { now: at('18:00'), asked: [] })).toBeNull();
  });

  it('olvida las visitas de hace más de una semana', () => {
    const due = bookingDueForReview([booking('b1', '2026-09-10', '14:00')], {
      now: at('18:00'),
      asked: [],
    });

    expect(due).toBeNull();
  });

  it('elige la visita más reciente cuando hay varias sin preguntar', () => {
    const bookings = [booking('viejo', '2026-09-25', '14:00'), booking('nuevo', TODAY, '14:00')];

    expect(bookingDueForReview(bookings, { now: at('18:00'), asked: [] })?.id).toBe('nuevo');
  });
});

describe('ReviewPromptStore', () => {
  let store: ReviewPromptStore;
  let auth: AuthStore;
  let bookings: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-28T23:00:00Z')); // 17:00 en Ciudad de México
    bookings = vi.fn().mockReturnValue(of([booking('b1', TODAY, '14:00')]));

    TestBed.configureTestingModule({
      providers: [{ provide: MeService, useValue: { bookings } }],
    });

    auth = TestBed.inject(AuthStore);
    store = TestBed.inject(ReviewPromptStore);
  });

  afterEach(() => vi.useRealTimers());

  it('propone la visita terminada del cliente que ya entró', () => {
    auth.setSession(session('cli-1'));
    store.check('America/Mexico_City');

    expect(store.booking()?.id).toBe('b1');
    expect(bookings).toHaveBeenCalledWith('past');
  });

  it('consulta una sola vez por sesión', () => {
    auth.setSession(session('cli-1'));
    store.check('America/Mexico_City');
    store.check('America/Mexico_City');

    expect(bookings).toHaveBeenCalledTimes(1);
  });

  it('descartado el anuncio no vuelve a salir para esa visita', () => {
    auth.setSession(session('cli-1'));
    store.check('America/Mexico_City');
    store.dismiss();
    store.reset();
    store.check('America/Mexico_City');

    expect(store.booking()).toBeNull();
  });

  it('no enseña la visita de un cliente al siguiente que entre', () => {
    auth.setSession(session('cli-1'));
    store.check('America/Mexico_City');
    expect(store.booking()?.id).toBe('b1');

    auth.clear();
    auth.setSession(session('cli-2'));
    TestBed.tick();

    expect(store.booking()).toBeNull();
  });

  it('sin cliente dentro no consulta nada', () => {
    store.check('America/Mexico_City');

    expect(bookings).not.toHaveBeenCalled();
  });

  it('si la consulta falla se reintenta en la siguiente visita', () => {
    auth.setSession(session('cli-1'));
    bookings.mockReturnValueOnce(throwError(() => new Error('offline')));
    store.check('America/Mexico_City');
    store.check('America/Mexico_City');

    expect(bookings).toHaveBeenCalledTimes(2);
    expect(store.booking()?.id).toBe('b1');
  });
});
