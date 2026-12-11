import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { Booking } from '../../api/bookings.types';
import { environment } from '../../../environments/environment';
import { BusinessContextService } from '../../core/services/business-context.service';
import { AppointmentsPage } from './appointments.page';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('AppointmentsPage', () => {
  let component: AppointmentsPage;
  let fixture: ComponentFixture<AppointmentsPage>;
  let http: HttpTestingController;

  const appointment: Booking = {
    id: 'a1',
    status: 'PENDING',
    date: '2026-09-15',
    startTime: '11:00',
    endTime: '12:00',
    partySize: null,
    notes: null,
    client: {
      id: 'c1',
      name: 'Cliente',
      phone: '+526692763493',
      email: null,
    },
    resource: { id: 'b1', name: 'Alan Cabrales', kind: 'STAFF' },
    service: {
      id: 's1',
      name: 'Corte clásico',
      durationMinutes: 60,
      price: 150,
    },
    reminderSentAt: null,
  };

  /** El escaparate lo pide el constructor, sólo por la URL de reseñas. */
  function flushBusinessProfile(googleReviewUrl: string | null = null): void {
    http
      .expectOne(`${environment.apiUrl}/public/${SLUG}`)
      .flush({
        id: 'n1',
        slug: SLUG,
        name: 'Barbería',
        type: 'BARBERSHOP',
        timezone: 'America/Mexico_City',
        address: 'Calle 1',
        phone: null,
        photo: null,
        headline: null,
        description: null,
        googleReviewUrl,
        resources: [],
        services: [],
      });
  }

  beforeEach(async () => {
    localStorage.clear();

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    TestBed.inject(BusinessContextService).enter(SLUG);

    fixture = TestBed.createComponent(AppointmentsPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    flushBusinessProfile();
    // El constructor pide ya la lista, sin esperar al gancho de Ionic. Se
    // vacía aquí para que cada prueba parta de una pantalla sin citas.
    http
      .expectOne(
        (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
      )
      .flush([]);
  });

  afterEach(() => {
    http.verify();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('pide las próximas citas al entrar', () => {
    component.ionViewWillEnter();

    const request = http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
    );
    expect(request.request.params.get('scope')).toBe('upcoming');

    request.flush([appointment]);
    expect(component.appointments()).toEqual([appointment]);
  });

  it('confirma una cita y recarga la lista', () => {
    component.ionViewWillEnter();
    http
      .expectOne(
        (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
      )
      .flush([appointment]);

    component.openDetail(appointment);
    component.confirm(appointment);

    http
      .expectOne(`${environment.apiUrl}/me/bookings/a1/confirm`)
      .flush({ ...appointment, status: 'CONFIRMED' });

    expect(component.selected()).toBeNull();
    http
      .expectOne(
        (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
      )
      .flush([{ ...appointment, status: 'CONFIRMED' }]);

    // Sin enlace de reseñas no hay a dónde invitarlo.
    expect(component.isThanking()).toBe(false);
  });

  it('con enlace de reseñas, al confirmar le da las gracias y lo invita a calificar', () => {
    const page = TestBed.createComponent(AppointmentsPage);
    page.detectChanges();
    flushBusinessProfile('https://g.page/r/barberia/review');
    http
      .expectOne(
        (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
      )
      .flush([appointment]);

    page.componentInstance.confirm(appointment);
    http
      .expectOne(`${environment.apiUrl}/me/bookings/a1/confirm`)
      .flush({ ...appointment, status: 'CONFIRMED' });
    http
      .expectOne(
        (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
      )
      .flush([{ ...appointment, status: 'CONFIRMED' }]);

    expect(page.componentInstance.isThanking()).toBe(true);
    expect(page.componentInstance.thanksMessage()).toContain('Barbería');
  });

  it('reagenda con el día y la hora elegidos', () => {
    component.openDetail(appointment);
    component.startReschedule();

    http
      .expectOne(
        (candidate) =>
          candidate.url ===
          `${environment.apiUrl}/public/${SLUG}/resources/b1/availability`,
      )
      .flush({
        date: component.rescheduleDate(),
        barberId: 'b1',
        serviceId: 's1',
        durationMinutes: 60,
        slots: [{ startTime: '09:00', endTime: '10:00' }],
      });

    component.chooseSlot({ startTime: '09:00', endTime: '10:00' });

    const request = http.expectOne(
      `${environment.apiUrl}/me/bookings/a1/reschedule`,
    );
    expect(request.request.body).toEqual({
      date: component.rescheduleDate(),
      startTime: '09:00',
    });

    request.flush({ ...appointment, startTime: '09:00', endTime: '10:00' });
    http
      .expectOne(
        (candidate) => candidate.url === `${environment.apiUrl}/me/bookings`,
      )
      .flush([]);
  });

  it('no ofrece reseña de una cita que sigue pendiente', () => {
    expect(component.canReview(appointment)).toBe(false);
  });

  it('ofrece reseña de una cita confirmada que ya pasó', () => {
    expect(
      component.canReview({
        ...appointment,
        status: 'CONFIRMED',
        date: '2020-01-01',
      }),
    ).toBe(true);
  });
});
