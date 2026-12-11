import { ComponentFixture, TestBed } from '@angular/core/testing';

import type { AvailabilitySlot } from '../../api/availability.types';
import { SlotPickerComponent } from './slot-picker.component';

describe('SlotPickerComponent', () => {
  let component: SlotPickerComponent;
  let fixture: ComponentFixture<SlotPickerComponent>;

  const slot: AvailabilitySlot = { startTime: '10:00', endTime: '10:30' };

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(SlotPickerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('slots', [slot]);
    fixture.detectChanges();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('avisa de que no quedan huecos cuando la lista viene vacía', () => {
    fixture.componentRef.setInput('slots', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.slot-picker__empty')).not.toBeNull();
  });

  it('marca la hora ya elegida', () => {
    fixture.componentRef.setInput('selectedStartTime', '10:00');
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.slot-picker__slot',
    );

    expect(button.classList).toContain('slot-picker__slot--selected');
  });

  it('bloquea las horas mientras se reserva una', () => {
    fixture.componentRef.setInput('slots', [
      slot,
      { startTime: '10:30', endTime: '11:00' },
    ]);
    fixture.componentRef.setInput('pendingStartTime', '10:00');
    fixture.detectChanges();

    const buttons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.slot-picker__slot'),
    );

    expect(buttons.every((button) => button.disabled)).toBe(true);
    expect(buttons[0].getAttribute('aria-busy')).toBe('true');
    expect(buttons[0].querySelector('ion-spinner')).not.toBeNull();
  });

  it('emite la hora al pulsarla', () => {
    const emitted: AvailabilitySlot[] = [];
    component.selected.subscribe((value) => emitted.push(value));

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.slot-picker__slot',
    );
    button.click();

    expect(emitted).toEqual([slot]);
  });
});
