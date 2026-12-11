import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, removeOutline } from 'ionicons/icons';

/**
 * Cuántas personas caben en una mesa: el `UIStepper` de iOS, con el número en
 * medio. Los botones sirven para lo normal (de 2 a 8), y el número también se
 * escribe, para el salón de 40.
 *
 * Es un control de formulario: va con `formControlName` y vale `null` mientras
 * no hay un número, que es lo que el formulario tiene que rechazar.
 */
@Component({
  selector: 'app-capacity-stepper',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './capacity-stepper.component.html',
  styleUrls: ['./capacity-stepper.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => CapacityStepperComponent),
      multi: true,
    },
  ],
})
export class CapacityStepperComponent implements ControlValueAccessor {
  readonly label = input('Capacidad');
  readonly hint = input<string | null>('Personas que caben');
  readonly min = input(1);
  readonly max = input(500);
  /** Para enlazar la etiqueta con el número. */
  readonly inputId = input('capacity');

  readonly value = signal<number | null>(null);
  readonly isDisabled = signal(false);

  readonly canDecrease = computed(
    () => !this.isDisabled() && (this.value() ?? 0) > this.min(),
  );
  readonly canIncrease = computed(
    () => !this.isDisabled() && (this.value() ?? 0) < this.max(),
  );

  private onChange: (value: number | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    addIcons({ addOutline, removeOutline });
  }

  writeValue(value: number | null): void {
    this.value.set(value ?? null);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  /** Sin número, el primer toque de cualquiera de los dos deja el mínimo. */
  step(direction: -1 | 1): void {
    const current = this.value();
    const next = current === null ? this.min() : current + direction;

    this.commit(this.clamp(next));
    this.onTouched();
  }

  /** Lo escrito: sólo dígitos; vacío es `null`, no cero. */
  type(event: Event): void {
    const field = event.target as HTMLInputElement;
    const digits = field.value.replace(/\D/g, '');

    if (digits !== field.value) {
      field.value = digits;
    }

    this.commit(digits === '' ? null : Math.min(Number(digits), this.max()));
  }

  /** Al salir del número se recoloca dentro del rango. */
  blur(): void {
    const current = this.value();

    if (current !== null && current < this.min()) {
      this.commit(this.min());
    }

    this.onTouched();
  }

  private clamp(value: number): number {
    return Math.min(Math.max(value, this.min()), this.max());
  }

  private commit(value: number | null): void {
    this.value.set(value);
    this.onChange(value);
  }
}
