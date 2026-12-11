import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  ServicePickerComponent,
  type PickableService,
} from './service-picker.component';

describe('ServicePickerComponent', () => {
  let component: ServicePickerComponent<PickableService>;
  let fixture: ComponentFixture<ServicePickerComponent<PickableService>>;

  const service: PickableService = {
    id: 's1',
    name: 'Corte clásico',
    durationMinutes: 30,
    price: 150,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({}).compileComponents();

    fixture = TestBed.createComponent(ServicePickerComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('services', [service]);
    fixture.detectChanges();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });

  it('muestra la duración del servicio', () => {
    const duration: HTMLElement = fixture.nativeElement.querySelector(
      '.service-picker__duration',
    );

    expect(duration.textContent?.trim()).toBe('30 min');
  });

  it('muestra el costo del servicio', () => {
    const host = fixture.nativeElement as HTMLElement;
    const price = host.querySelector('.service-picker__price');

    expect(price?.textContent).toContain('150.00');
  });

  it('un servicio sin precio no enseña importe', () => {
    fixture.componentRef.setInput('services', [
      { ...service, price: null },
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    // Preferible a un $0.00 que el cliente leería como gratis.
    expect(host.querySelector('.service-picker__price')).toBeNull();
  });

  it('emite el servicio al pulsarlo', () => {
    const emitted: PickableService[] = [];
    component.selected.subscribe((value) => emitted.push(value));

    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      '.service-picker__button',
    );
    button.click();

    expect(emitted).toEqual([service]);
  });

  it('elegible: marca sólo la fila elegida y lo dice al lector de pantalla', () => {
    fixture.componentRef.setInput('selectable', true);
    fixture.componentRef.setInput('selectedId', service.id);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const button = host.querySelector('.service-picker__button');

    expect(host.querySelector('.service-picker__check')).not.toBeNull();
    expect(button?.getAttribute('aria-pressed')).toBe('true');
  });

  it('sin elegir no lleva marca ni aria-pressed', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('.service-picker__check')).toBeNull();
    expect(host.querySelector('.service-picker__button')?.hasAttribute('aria-pressed')).toBe(false);
  });
});
