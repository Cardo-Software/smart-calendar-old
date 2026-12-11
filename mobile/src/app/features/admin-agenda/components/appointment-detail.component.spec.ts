import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { Booking } from '../../../api/bookings.types';
import type { Resource } from '../../../api/resources.types';
import type { Service } from '../../../api/services.types';
import { environment } from '../../../../environments/environment';
import { shiftCalendarDay, today } from '../../../shared/utils/calendar-day';
import { AppointmentDetailComponent } from './appointment-detail.component';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('AppointmentDetailComponent', () => {
  let component: AppointmentDetailComponent;
  let fixture: ComponentFixture<AppointmentDetailComponent>;
  let http: HttpTestingController;

  /** Mañana: una reserva viva que todavía no se puede cerrar. */
  const upcoming: Booking = {
    id: 'a1',
    status: 'PENDING',
    date: shiftCalendarDay(today(), 1),
    startTime: '11:00',
    endTime: '12:00',
    partySize: null,
    notes: null,
    client: {
      id: 'c1',
      name: 'Rosa Medina',
      phone: '+526692763493',
      email: null,
    },
    resource: { id: 'r1', name: 'Alan Cabrales', kind: 'STAFF' },
    service: {
      id: 's1',
      name: 'Corte clásico',
      durationMinutes: 60,
      price: 150,
    },
    reminderSentAt: null,
  };

  const resources: Resource[] = [
    { id: 'r1', name: 'Alan Cabrales', kind: 'STAFF', description: null, photo: null, capacity: null, zone: null },
    { id: 'r2', name: 'Ana López', kind: 'STAFF', description: null, photo: null, capacity: null, zone: null },
  ];

  /** El catálogo del negocio: el corte lo dan los dos, el tinte sólo Ana. */
  const catalogue: Service[] = [
    { id: 's1', name: 'Corte clásico', durationMinutes: 60, price: 150, resourceIds: ['r1', 'r2'] },
    { id: 's2', name: 'Tinte', durationMinutes: 90, price: 400, resourceIds: ['r2'] },
  ];

  const bookingsUrl = `${environment.apiUrl}/bookings`;

  function availabilityUrl(resourceId: string): string {
    return `${environment.apiUrl}/public/${SLUG}/resources/${resourceId}/availability`;
  }

  function flushAvailability(resourceId: string, serviceId: string, slots = [{ startTime: '09:00', endTime: '10:00' }]): void {
    http
      .expectOne((candidate) => candidate.url === availabilityUrl(resourceId))
      .flush({
        date: upcoming.date,
        resourceId,
        serviceId,
        durationMinutes: 60,
        slots,
      });
  }

  function setBooking(booking: Booking): void {
    fixture.componentRef.setInput('appointment', booking);
    fixture.detectChanges();
  }

  function terms(): string[] {
    const host = fixture.nativeElement as HTMLElement;

    return [...host.querySelectorAll('.appointment-detail__term')].map(
      (term) => term.textContent ?? '',
    );
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    // La disponibilidad cuelga del escaparate del negocio de la sesión.

    localStorage.setItem('sc.accessToken', 'token');

    localStorage.setItem(

      'sc.business',

      JSON.stringify({

        id: 'n1',

        slug: SLUG,

        name: 'Estética Luz',

        type: 'SALON',

        timezone: 'America/Mexico_City',

      }),

    );


    fixture = TestBed.createComponent(AppointmentDetailComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('barbers', resources);
    setBooking(upcoming);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('enseña el costo con el que se reservó', () => {
    const host = fixture.nativeElement as HTMLElement;
    const rows = [...host.querySelectorAll('.appointment-detail__row')];
    const cost = rows.find((row) =>
      row.querySelector('.appointment-detail__term')?.textContent?.includes(
        'Costo',
      ),
    );

    expect(cost?.textContent).toContain('150.00');
  });

  it('una reserva sin precio no enseña la fila del costo', () => {
    setBooking({ ...upcoming, service: { ...upcoming.service, price: null } });

    expect(terms().some((term) => term.includes('Costo'))).toBe(false);
  });

  it('confirma y avisa de que el día cambió', () => {
    const messages: string[] = [];
    component.done.subscribe((value) => messages.push(value));

    component.confirm();
    http
      .expectOne(`${bookingsUrl}/a1/confirm`)
      .flush({ ...upcoming, status: 'CONFIRMED' });

    expect(messages).toEqual(['Cita confirmada.']);
  });

  it('pide al cliente que confirme sin tocar la reserva', () => {
    const changed: string[] = [];
    const notices: string[] = [];
    component.done.subscribe((value) => changed.push(value));
    component.notified.subscribe((value) => notices.push(value));

    component.requestConfirmation();
    http.expectOne(`${bookingsUrl}/a1/request-confirmation`).flush(upcoming);

    expect(changed).toEqual([]);
    expect(notices[0]).toContain('Rosa Medina');
  });

  describe('cerrar la reserva', () => {
    it('no se ofrece antes de su día', () => {
      expect(component.isActive()).toBe(true);
      expect(component.canClose()).toBe(false);
    });

    it('se ofrece el mismo día y marca atendida', () => {
      setBooking({ ...upcoming, date: today() });
      expect(component.canClose()).toBe(true);

      const messages: string[] = [];
      component.done.subscribe((value) => messages.push(value));

      component.complete();
      http
        .expectOne(`${bookingsUrl}/a1/complete`)
        .flush({ ...upcoming, status: 'COMPLETED' });

      expect(messages).toEqual(['Cita marcada como atendida.']);
    });

    it('deja constancia de que no vino', () => {
      setBooking({ ...upcoming, date: shiftCalendarDay(today(), -1) });

      component.noShow();
      http
        .expectOne(`${bookingsUrl}/a1/no-show`)
        .flush({ ...upcoming, status: 'NO_SHOW' });
    });

    it('sobre lo ya cerrado no se ofrece nada', () => {
      setBooking({ ...upcoming, status: 'COMPLETED', date: today() });

      expect(component.isActive()).toBe(false);
      expect(component.canClose()).toBe(false);
    });
  });

  it('manda sólo el día y la hora cuando el recurso no cambia', () => {
    component.startReschedule();

    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);
    flushAvailability('r1', 's1');

    // Del catálogo sólo queda lo que ofrece el recurso de la reserva.
    expect(component.services().map((service) => service.id)).toEqual(['s1']);

    component.chooseSlot({ startTime: '09:00', endTime: '10:00' });

    const request = http.expectOne(`${bookingsUrl}/a1/reschedule`);
    expect(request.request.body).toEqual({
      date: upcoming.date,
      startTime: '09:00',
    });

    request.flush({ ...upcoming, startTime: '09:00', endTime: '10:00' });
  });

  it('al pasarla a otro recurso conserva el servicio si también lo da', () => {
    component.startReschedule();
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);
    flushAvailability('r1', 's1', []);

    component.changeBarber({
      detail: { value: 'r2' },
    } as unknown as Parameters<AppointmentDetailComponent['changeBarber']>[0]);

    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);

    expect(component.serviceId()).toBe('s1');
    expect(component.services().map((service) => service.id)).toEqual([
      's1',
      's2',
    ]);

    flushAvailability('r2', 's1', [{ startTime: '12:00', endTime: '13:00' }]);

    component.chooseSlot({ startTime: '12:00', endTime: '13:00' });

    const request = http.expectOne(`${bookingsUrl}/a1/reschedule`);
    expect(request.request.body).toEqual({
      date: upcoming.date,
      startTime: '12:00',
      resourceId: 'r2',
    });

    request.flush({ ...upcoming, startTime: '12:00', endTime: '13:00' });
  });

  it('deja un mensaje si la reserva ya no se puede cancelar', () => {
    const changed: string[] = [];
    component.done.subscribe((value) => changed.push(value));

    component.cancel();

    http.expectOne(`${bookingsUrl}/a1/cancel`).flush(
      {
        type: 'CONFLICT',
        action: 'RELOAD',
        code: 'BOOKING_ALREADY_CANCELLED',
        message: 'La reserva ya estaba cancelada.',
        parameters: {},
      },
      { status: 409, statusText: 'Conflict' },
    );

    expect(changed).toEqual([]);
    expect(component.errorMessage()).not.toBeNull();
    expect(component.isWorking()).toBe(false);
  });
});
