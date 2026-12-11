import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import type { ClientDetail } from '../../api/clients.types';
import { environment } from '../../../environments/environment';
import { ClientDetailPage } from './client-detail.page';

describe('ClientDetailPage', () => {
  let component: ClientDetailPage;
  let fixture: ComponentFixture<ClientDetailPage>;
  let http: HttpTestingController;

  const client: ClientDetail = {
    id: 'c1',
    name: 'Rosa Medina',
    phone: '+526692763493',
    email: 'rosa@ejemplo.com',
    hasAccess: false,
    bookings: [
      {
        id: 'a1',
        status: 'CONFIRMED',
        date: '2026-09-15',
        startTime: '11:00',
        endTime: '12:00',
        partySize: null,
        notes: null,
        client: {
          id: 'c1',
          name: 'Rosa Medina',
          phone: '+526692763493',
          email: 'rosa@ejemplo.com',
        },
        resource: { id: 'r1', name: 'Alan Cabrales', kind: 'STAFF' },
        service: {
          id: 's1',
          name: 'Corte clásico',
          durationMinutes: 60,
          price: 150,
        },
        reminderSentAt: null,
      },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientDetailPage);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('clientId', 'c1');
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
  });

  it('pide la ficha del id de la ruta', () => {
    http.expectOne(`${environment.apiUrl}/clients/c1`).flush(client);

    expect(component.client()).toEqual(client);
    expect(component.isLoading()).toBe(false);
  });

  it('pinta el historial con quién atendió cada reserva', () => {
    http.expectOne(`${environment.apiUrl}/clients/c1`).flush(client);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Corte clásico · Alan Cabrales');
    expect(component.readableDate(client.bookings[0])).toContain('septiembre');
  });

  it('avisa si la ficha no tiene cuenta en la app', () => {
    http.expectOne(`${environment.apiUrl}/clients/c1`).flush(client);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Ficha sin cuenta');
  });

  it('abre una reserva del historial en la agenda', () => {
    http.expectOne(`${environment.apiUrl}/clients/c1`).flush(client);
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);

    component.openBooking(client.bookings[0]);

    expect(navigate).toHaveBeenCalledWith(['/admin/agenda'], {
      queryParams: { bookingId: 'a1' },
    });
  });

  it('deja un mensaje si la ficha no carga', () => {
    http
      .expectOne(`${environment.apiUrl}/clients/c1`)
      .flush(
        { type: 'NOT_FOUND', code: 'CLIENT_NOT_FOUND', message: 'No existe', parameters: {} },
        { status: 404, statusText: 'Not Found' },
      );

    expect(component.errorMessage()).not.toBeNull();
  });
});
