import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { Booking } from '../../../api/bookings.types';
import { AppointmentCardComponent } from './appointment-card.component';

describe('AppointmentCardComponent', () => {
  let component: AppointmentCardComponent;
  let fixture: ComponentFixture<AppointmentCardComponent>;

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

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(AppointmentCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('appointment', appointment);
    fixture.componentRef.setInput('readableDate', 'martes, 15 de septiembre');
    fixture.detectChanges();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('encabeza la tarjeta con el día y el mes, como una hoja de calendario', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.appointment-card__day')?.textContent).toBe('15');
    expect(
      host.querySelector('.appointment-card__month')?.textContent?.toLowerCase(),
    ).toContain('sep');
  });

  it('enseña el costo con el que se reservó', () => {
    const host = fixture.nativeElement as HTMLElement;
    const price = host.querySelector('.appointment-card__price');

    expect(price?.textContent).toContain('150.00');
  });

  it('una cita sin precio guardado no enseña importe', () => {
    fixture.componentRef.setInput('appointment', {
      ...appointment,
      service: { ...appointment.service, price: null },
    });
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.appointment-card__price')).toBeNull();
  });

  it('sólo invita a dejar reseña cuando se le indica', () => {
    expect(
      fixture.nativeElement.querySelector('.appointment-card__review'),
    ).toBeNull();

    fixture.componentRef.setInput('canReview', true);
    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelector('.appointment-card__review'),
    ).not.toBeNull();
  });

  it('emite la cita al pulsarla', () => {
    const emitted: Booking[] = [];
    component.opened.subscribe((value) => emitted.push(value));

    fixture.nativeElement.querySelector('.appointment-card').click();

    expect(emitted).toEqual([appointment]);
  });
});
