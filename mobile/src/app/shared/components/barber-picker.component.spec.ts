import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  BarberPickerComponent,
  type PickableBarber,
} from './barber-picker.component';

describe('BarberPickerComponent', () => {
  let component: BarberPickerComponent<PickableBarber>;
  let fixture: ComponentFixture<BarberPickerComponent<PickableBarber>>;

  const barber: PickableBarber = {
    id: 'b1',
    name: 'ana lópez',
    description: 'Degradados',
    photo: null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(BarberPickerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('barbers', [barber]);
    fixture.detectChanges();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('usa la inicial en mayúscula cuando no hay foto', () => {
    expect(component.initial(barber.name)).toBe('A');
  });

  it('emite el barbero al pulsarlo', () => {
    const emitted: PickableBarber[] = [];
    component.selected.subscribe((value) => emitted.push(value));

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.barber-picker__button',
    );
    button.click();

    expect(emitted).toEqual([barber]);
  });

  it('elegible: marca sólo la fila elegida y lo dice al lector de pantalla', () => {
    fixture.componentRef.setInput('selectable', true);
    fixture.componentRef.setInput('selectedId', barber.id);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const button = host.querySelector('.barber-picker__button');

    expect(host.querySelector('.barber-picker__check')).not.toBeNull();
    expect(button?.getAttribute('aria-pressed')).toBe('true');
  });

  it('sin elegir no lleva marca ni aria-pressed', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.barber-picker__check')).toBeNull();
    expect(
      host
        .querySelector('.barber-picker__button')
        ?.hasAttribute('aria-pressed'),
    ).toBe(false);
  });
});
