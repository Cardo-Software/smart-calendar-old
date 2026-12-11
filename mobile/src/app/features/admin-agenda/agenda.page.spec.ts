import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import type { Booking } from '../../api/bookings.types';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { environment } from '../../../environments/environment';
import { AgendaPage } from './agenda.page';

describe('AgendaPage', () => {
  let component: AgendaPage;
  let fixture: ComponentFixture<AgendaPage>;
  let http: HttpTestingController;

  /** Los avisos del servidor: aquí se disparan a mano. */
  let serverChanges: Subject<void>;

  const booking: Booking = {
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
    resource: { id: 'r1', name: 'Alan Cabrales', kind: 'STAFF' },
    service: {
      id: 's1',
      name: 'Corte clásico',
      durationMinutes: 60,
      price: 150,
    },
    reminderSentAt: null,
  };

  function expectDayRequest() {
    return http.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/bookings`,
    );
  }

  function create(bookingId?: string): void {
    fixture = TestBed.createComponent(AgendaPage);
    component = fixture.componentInstance;

    if (bookingId) {
      fixture.componentRef.setInput('bookingId', bookingId);
    }

    fixture.detectChanges();

    // La lista de recursos la pide el constructor, para el filtro de arriba.
    http
      .expectOne(`${environment.apiUrl}/resources`)
      .flush([
        { id: 'r1', name: 'Alan Cabrales', kind: 'STAFF', description: null, photo: null, capacity: null },
        { id: 'r2', name: 'Ana López', kind: 'STAFF', description: null, photo: null, capacity: null },
      ]);
  }

  beforeEach(async () => {
    serverChanges = new Subject<void>();

    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: LiveUpdatesService,
          useValue: { panelChanges: () => serverChanges },
        },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe('al entrar sin reserva', () => {
    beforeEach(() => create());

    it('pide la agenda de hoy de todos', () => {
      const request = expectDayRequest();
      expect(request.request.params.get('date')).toBe(component.today);
      expect(request.request.params.has('resourceId')).toBe(false);

      request.flush([booking]);
      expect(component.appointments()).toEqual([booking]);
    });

    it('un aviso del servidor la pone al día sin esqueleto, y la hoja abierta también', () => {
      expectDayRequest().flush([booking]);
      component.openDetail(booking);

      serverChanges.next();

      expect(component.isLoading()).toBe(false);

      const confirmed: Booking = { ...booking, status: 'CONFIRMED' };
      expectDayRequest().flush([confirmed]);

      expect(component.appointments()).toEqual([confirmed]);
      expect(component.selected()).toEqual(confirmed);
    });

    it('si el refresco del aviso falla, se queda lo que se veía', () => {
      expectDayRequest().flush([booking]);

      serverChanges.next();
      expectDayRequest().flush(null, { status: 500, statusText: 'Error' });

      expect(component.appointments()).toEqual([booking]);
      expect(component.errorMessage()).toBeNull();
    });

    it('cuenta las citas del día por estado', () => {
      expectDayRequest().flush([
        booking,
        { ...booking, id: 'a2', status: 'CONFIRMED' },
        { ...booking, id: 'a3', status: 'CANCELLED' },
        { ...booking, id: 'a4', status: 'NO_SHOW' },
      ]);

      expect(component.activeCount()).toBe(2);
      expect(component.confirmedCount()).toBe(1);
      expect(component.pendingCount()).toBe(1);
    });

    it('pide otro día al moverse hacia atrás', () => {
      expectDayRequest().flush([]);

      component.shiftDay(-1);

      const request = expectDayRequest();
      expect(request.request.params.get('date')).not.toBe(component.today);
      expect(component.isToday()).toBe(false);
      request.flush([]);
    });

    it('filtra por recurso sin salir del día', () => {
      expectDayRequest().flush([]);

      component.changeResourceFilter({
        detail: { value: 'r2' },
      } as unknown as Parameters<AgendaPage['changeResourceFilter']>[0]);

      const request = expectDayRequest();
      expect(request.request.params.get('resourceId')).toBe('r2');
      expect(request.request.params.get('date')).toBe(component.today);
      request.flush([]);
    });

    it('cierra el detalle y recarga cuando la cita cambia', () => {
      expectDayRequest().flush([booking]);

      component.openDetail(booking);
      component.onAppointmentChanged('Cita confirmada.');

      expect(component.selected()).toBeNull();
      expect(component.toastMessage()).toBe('Cita confirmada.');
      expectDayRequest().flush([]);
    });

    it('se mueve al día de la cita recién agendada', () => {
      expectDayRequest().flush([]);

      component.onCreated({ ...booking, date: '2026-10-02' });

      expect(component.date()).toBe('2026-10-02');
      expect(component.isCreating()).toBe(false);

      const request = expectDayRequest();
      expect(request.request.params.get('date')).toBe('2026-10-02');
      request.flush([]);
    });
  });

  it('con una reserva en la URL salta a su día y la abre', () => {
    create('a1');

    http
      .expectOne(`${environment.apiUrl}/bookings/a1`)
      .flush({ ...booking, date: '2026-10-05' });

    expect(component.date()).toBe('2026-10-05');
    expect(component.selected()?.id).toBe('a1');

    const request = expectDayRequest();
    expect(request.request.params.get('date')).toBe('2026-10-05');
    request.flush([booking]);
  });
});
