import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkOutline, pricetagsOutline } from 'ionicons/icons';

import { formatPrice } from '../utils/money';
import { EmptyStateComponent } from './empty-state.component';

/**
 * Lo único que el selector necesita saber de un servicio. Igual que el de
 * barberos, se declara aquí para servir al escaparate y al mostrador sin
 * atarse a ninguna de las dos APIs.
 */
export interface PickableService {
  id: string;
  name: string;
  durationMinutes: number;
  /** Pesos con decimales, o null si no tiene precio anunciado. */
  price: number | null;
}

/** Qué servicio: su duración es la que marca las horas disponibles. */
@Component({
  selector: 'app-service-picker',
  imports: [IonIcon, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './service-picker.component.html',
  styleUrls: ['./service-picker.component.scss'],
})
export class ServicePickerComponent<T extends PickableService> {
  readonly services = input.required<readonly T[]>();
  /**
   * Se elige y luego se sigue con otro botón (la reserva del cliente): la
   * fila elegida lleva la marca. Sin esto, tocar ya es avanzar (el mostrador).
   */
  readonly selectable = input(false);
  readonly selectedId = input<string | null>(null);
  /** Devuelve el mismo objeto que recibió: quien lo usa no pierde sus campos. */
  readonly selected = output<T>();

  readonly formatPrice = formatPrice;

  constructor() {
    addIcons({ checkmarkOutline, pricetagsOutline });
  }
}
