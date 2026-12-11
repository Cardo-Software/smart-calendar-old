import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { Booking } from '../../../api/bookings.types';
import type { Client } from '../../../api/clients.types';
import type { Resource } from '../../../api/resources.types';
import type { Service } from '../../../api/services.types';
import { environment } from '../../../../environments/environment';
import { NewAppointmentComponent } from './new-appointment.component';

/** El negocio de la URL, `/n/estetica-luz`. */
const SLUG = 'estetica-luz';

describe('NewAppointmentComponent', () => {
  let component: NewAppointmentComponent;
  let fixture: ComponentFixture<NewAppointmentComponent>;
  let http: HttpTestingController;

  const client: Client = {
    id: 'c1',
    name: 'Rosa Medina',
    phone: '+526692763493',
    email: null,
    hasAccess: true,
  };

  const resource: Resource = {
    id: 'r1',
    name: 'Alan Cabrales',
    kind: 'STAFF',
    description: null,
    photo: null,
    capacity: null,
    zone: null,
  };

  const catalogue: Service[] = [
    { id: 's1', name: 'Corte clásico', durationMinutes: 60, price: 150, resourceIds: ['r1'] },
    { id: 's2', name: 'Tinte', durationMinutes: 90, price: 400, resourceIds: ['r2'] },
  ];

  function expectClientsRequest() {
    return http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/clients`,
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


    fixture = TestBed.createComponent(NewAppointmentComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    expectClientsRequest().flush([client]);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('empieza preguntando para quién es la cita', () => {
    expect(component.step()).toBe('cliente');
    expect(component.clients()).toEqual([client]);
  });

  it('busca entre los clientes que ya tienen ficha', () => {
    component.searchClients('rosa');

    const request = expectClientsRequest();
    expect(request.request.params.get('search')).toBe('rosa');
    request.flush([client]);
  });

  it('no ofrece dar de alta: explica que el cliente se registra en la app', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.new-appointment__hint')?.textContent).toContain(
      'se registra en la app',
    );
    expect(host.textContent).not.toContain('Nuevo cliente');
  });

  it('recorre los pasos hasta crear la reserva del cliente elegido', () => {
    component.chooseClient(client);
    expect(component.step()).toBe('servicio');
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);

    component.chooseService(catalogue[0]);
    expect(component.step()).toBe('recurso');
    http
      .expectOne(`${environment.apiUrl}/resources`)
      .flush([resource, { ...resource, id: 'r2', name: 'Otro' }]);

    // Sólo quien da el servicio elegido.
    expect(component.candidates().map((item) => item.id)).toEqual(['r1']);

    component.chooseResource(resource);
    expect(component.step()).toBe('horario');
    http
      .expectOne(
        (candidate) =>
          candidate.url ===
          `${environment.apiUrl}/public/${SLUG}/resources/r1/availability`,
      )
      .flush({
        date: component.today,
        resourceId: 'r1',
        serviceId: 's1',
        durationMinutes: 60,
        slots: [{ startTime: '10:00', endTime: '11:00' }],
      });

    const created: Booking[] = [];
    component.created.subscribe((value) => created.push(value));

    component.chooseSlot({ startTime: '10:00', endTime: '11:00' });

    const request = http.expectOne(`${environment.apiUrl}/bookings`);
    expect(request.request.body).toEqual({
      clientId: 'c1',
      resourceId: 'r1',
      serviceId: 's1',
      date: component.today,
      startTime: '10:00',
    });

    request.flush({
      id: 'a1',
      status: 'CONFIRMED',
      date: component.today,
      startTime: '10:00',
      endTime: '11:00',
      partySize: null,
      notes: null,
      client: { id: 'c1', name: client.name, phone: client.phone, email: null },
      resource: { id: 'r1', name: resource.name, kind: 'STAFF' },
      service: { id: 's1', name: 'Corte clásico', durationMinutes: 60, price: 150 },
      reminderSentAt: null,
    } satisfies Booking);

    expect(created.length).toBe(1);
  });

  describe('en un restaurante', () => {
    const table: Resource = {
      ...resource,
      id: 't1',
      name: 'Mesa 1',
      kind: 'TABLE',
      capacity: 4,
    };
    const small: Resource = { ...table, id: 't2', name: 'Mesa 2', capacity: 2 };
    const dinner: Service = {
      id: 's1',
      name: 'Cena',
      durationMinutes: 90,
      price: null,
      resourceIds: ['t1', 't2'],
    };

    // La sesión lee el giro al crearse: se vuelve a montar con un restaurante.
    beforeEach(async () => {
      http.verify();
      TestBed.resetTestingModule();
      localStorage.setItem(
        'sc.business',
        JSON.stringify({
          id: 'n1',
          slug: SLUG,
          name: 'La Fonda',
          type: 'RESTAURANT',
          timezone: 'America/Mexico_City',
        }),
      );

      await TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting()],
      }).compileComponents();

      fixture = TestBed.createComponent(NewAppointmentComponent);
      component = fixture.componentInstance;
      http = TestBed.inject(HttpTestingController);
      fixture.detectChanges();
      expectClientsRequest().flush([client]);
    });

    it('pregunta para cuántas personas y sólo ofrece las mesas donde caben', () => {
      component.chooseClient(client);
      expect(component.step()).toBe('personas');
      http.expectOne(`${environment.apiUrl}/resources`).flush([table, small]);
      expect(component.maxPartySize()).toBe(4);

      component.partySize.setValue(3);
      component.confirmPartySize();
      expect(component.step()).toBe('servicio');
      http.expectOne(`${environment.apiUrl}/services`).flush([dinner]);

      component.chooseService(dinner);
      expect(component.candidates().map((item) => item.id)).toEqual(['t1']);

      component.chooseResource(table);
      const availability = http.expectOne(
        (candidate) =>
          candidate.url ===
          `${environment.apiUrl}/public/${SLUG}/resources/t1/availability`,
      );
      expect(String(availability.request.params.get('partySize'))).toBe('3');
      availability.flush({
        date: component.today,
        resourceId: 't1',
        serviceId: 's1',
        durationMinutes: 90,
        slots: [{ startTime: '20:00', endTime: '21:30' }],
      });

      component.chooseSlot({ startTime: '20:00', endTime: '21:30' });

      const request = http.expectOne(`${environment.apiUrl}/bookings`);
      expect(request.request.body).toEqual({
        clientId: 'c1',
        resourceId: 't1',
        serviceId: 's1',
        date: component.today,
        startTime: '20:00',
        partySize: 3,
      });
    });

    it('vuelve a los comensales desde el servicio', () => {
      component.chooseClient(client);
      http.expectOne(`${environment.apiUrl}/resources`).flush([table]);
      component.confirmPartySize();
      http.expectOne(`${environment.apiUrl}/services`).flush([dinner]);

      component.back();

      expect(component.step()).toBe('personas');
    });
  });

  it('al volver atrás se sigue con lo elegido sin repetirlo', () => {
    component.chooseClient(client);
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);
    component.chooseService(catalogue[0]);
    http.expectOne(`${environment.apiUrl}/resources`).flush([resource]);
    component.chooseResource(resource);
    const availability = (candidate: { url: string }) =>
      candidate.url ===
      `${environment.apiUrl}/public/${SLUG}/resources/r1/availability`;
    const slots = {
      date: component.today,
      resourceId: 'r1',
      serviceId: 's1',
      durationMinutes: 60,
      slots: [{ startTime: '10:00', endTime: '11:00' }],
    };
    http.expectOne(availability).flush(slots);

    component.back();
    component.back();
    expect(component.step()).toBe('servicio');
    expect(component.forwardChoice()).toBe(catalogue[0].name);

    // Adelante dos veces con lo mismo: nada se soltó por el camino.
    component.forward();
    expect(component.step()).toBe('recurso');
    expect(component.resource()?.id).toBe('r1');

    component.forward();
    http.expectOne(availability).flush(slots);
    expect(component.step()).toBe('horario');
    expect(component.client()?.id).toBe('c1');
  });

  it('elegir otro servicio suelta a quien daba el anterior', () => {
    const other = { ...catalogue[0], id: 's2', name: 'Barba' };

    component.chooseClient(client);
    http.expectOne(`${environment.apiUrl}/services`).flush([...catalogue, other]);
    component.chooseService(catalogue[0]);
    http.expectOne(`${environment.apiUrl}/resources`).flush([resource]);
    component.chooseResource(resource);
    http
      .expectOne(
        (candidate) =>
          candidate.url ===
          `${environment.apiUrl}/public/${SLUG}/resources/r1/availability`,
      )
      .flush({
        date: component.today,
        resourceId: 'r1',
        serviceId: 's1',
        durationMinutes: 60,
        slots: [],
      });

    component.back();
    component.back();
    component.chooseService(other);

    expect(component.resource()).toBeNull();
    expect(component.forwardChoice()).toBeNull();
  });

  it('si la hora se acaba de ocupar, vuelve a pedir las libres', () => {
    component.chooseClient(client);
    http.expectOne(`${environment.apiUrl}/services`).flush(catalogue);
    component.chooseService(catalogue[0]);
    http.expectOne(`${environment.apiUrl}/resources`).flush([resource]);
    component.chooseResource(resource);

    const availability = (candidate: { url: string }) =>
      candidate.url ===
      `${environment.apiUrl}/public/${SLUG}/resources/r1/availability`;
    const slots = {
      date: component.today,
      resourceId: 'r1',
      serviceId: 's1',
      durationMinutes: 60,
      slots: [{ startTime: '10:00', endTime: '11:00' }],
    };
    http.expectOne(availability).flush(slots);

    component.chooseSlot({ startTime: '10:00', endTime: '11:00' });
    http.expectOne(`${environment.apiUrl}/bookings`).flush(
      {
        type: 'CONFLICT',
        action: 'RELOAD',
        code: 'SLOT_TAKEN',
        message: 'Esa hora ya no está libre.',
        parameters: {},
      },
      { status: 409, statusText: 'Conflict' },
    );

    expect(component.errorMessage()).not.toBeNull();
    http.expectOne(availability).flush({ ...slots, slots: [] });
  });
});
