import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CapacityStepperComponent } from './capacity-stepper.component';

describe('CapacityStepperComponent', () => {
  let fixture: ComponentFixture<CapacityStepperComponent>;
  let component: CapacityStepperComponent;
  let changes: (number | null)[];

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CapacityStepperComponent] });
    fixture = TestBed.createComponent(CapacityStepperComponent);
    component = fixture.componentInstance;
    changes = [];
    component.registerOnChange((value) => changes.push(value));
    fixture.detectChanges();
  });

  function typeValue(text: string): void {
    const field = fixture.nativeElement.querySelector(
      '.capacity-stepper__value',
    ) as HTMLInputElement;
    field.value = text;
    field.dispatchEvent(new Event('input'));
  }

  it('sin número, el primer toque deja el mínimo', () => {
    component.step(1);

    expect(changes).toEqual([1]);
  });

  it('sube y baja de uno en uno sin salirse del rango', () => {
    component.writeValue(2);

    component.step(-1);
    component.step(-1);
    component.step(1);

    expect(changes).toEqual([1, 1, 2]);
  });

  it('el botón de menos se apaga en el mínimo', () => {
    component.writeValue(1);

    expect(component.canDecrease()).toBe(false);
    expect(component.canIncrease()).toBe(true);
  });

  it('acepta lo escrito, sin letras y sin pasar del máximo', () => {
    typeValue('4a');
    typeValue('900');

    expect(changes).toEqual([4, 500]);
  });

  it('borrar el número lo deja vacío, no en cero', () => {
    component.writeValue(6);
    typeValue('');

    expect(changes).toEqual([null]);
  });

  it('un cero escrito vuelve al mínimo al salir del campo', () => {
    typeValue('0');
    component.blur();

    expect(changes).toEqual([0, 1]);
  });

  it('deshabilitado, no deja tocar ninguno de los dos', () => {
    component.writeValue(4);
    component.setDisabledState(true);

    expect(component.canDecrease()).toBe(false);
    expect(component.canIncrease()).toBe(false);
  });
});
