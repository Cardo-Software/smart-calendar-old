import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { Booking } from '../../../api/bookings.types';
import { AgendaCardComponent } from './agenda-card.component';

describe('AgendaCardComponent', () => {
  let component: AgendaCardComponent;
  let fixture: ComponentFixture<AgendaCardComponent>;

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

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(AgendaCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('appointment', booking);
    fixture.detectChanges();
  });

  it('enseña la hora, el cliente y quién atiende', () => {
    const text: string = fixture.nativeElement.textContent;

    expect(text).toContain('11:00');
    expect(text).toContain('Rosa Medina');
    expect(text).toContain('Alan Cabrales');
  });

  it('emite la reserva al pulsarla', () => {
    const emitted: Booking[] = [];
    component.opened.subscribe((value) => emitted.push(value));

    const button: HTMLButtonElement =
      fixture.nativeElement.querySelector('.agenda-card');
    button.click();

    expect(emitted).toEqual([booking]);
  });
});
