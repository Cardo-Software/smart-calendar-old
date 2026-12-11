import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  checkmarkOutline,
  chevronForwardOutline,
  peopleOutline,
} from 'ionicons/icons';

import { EmptyStateComponent } from './empty-state.component';

/**
 * Lo único que el selector necesita saber de un barbero. Se declara aquí y no
 * se toma de una API concreta porque el mismo paso sirve al escaparate, que
 * lee recursos públicos, y al mostrador, que lee los del panel.
 */
export interface PickableBarber {
  id: string;
  name: string;
  /** Especialidad o nota corta bajo el nombre. */
  description: string | null;
  /**
   * La zona de una mesa, que se enseña en lugar de la nota: su nombre en el
   * escaparate, la zona entera en el mostrador.
   */
  zone?: string | { name: string } | null;
  photo: string | null;
}

/**
 * Con quién se corta el pelo. Es el mismo paso en la reserva del cliente y
 * en la cita que agenda el mostrador, así que vive fuera de las dos.
 */
@Component({
  selector: 'app-barber-picker',
  imports: [IonIcon, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './barber-picker.component.html',
  styleUrls: ['./barber-picker.component.scss'],
})
export class BarberPickerComponent<T extends PickableBarber> {
  readonly barbers = input.required<readonly T[]>();
  /**
   * Lo que se lee cuando no hay nadie. Lo pone quien lo usa, con el nombre
   * que el giro da a quien atiende: en un spa no hay barberos.
   */
  readonly emptyMessage = input('Todavía no hay nada disponible para reservar.');
  /** El icono de la lista vacía; quien lo cambia lo registra con `addIcons`. */
  readonly emptyIcon = input('people-outline');
  /**
   * Se elige y luego se sigue con otro botón (la reserva del cliente): la
   * fila elegida lleva la marca y no hay chevrón, porque tocar no navega.
   */
  readonly selectable = input(false);
  readonly selectedId = input<string | null>(null);
  /** Devuelve el mismo objeto que recibió: quien lo usa no pierde sus campos. */
  readonly selected = output<T>();

  constructor() {
    addIcons({ checkmarkOutline, chevronForwardOutline, peopleOutline });
  }

  /** Bajo el nombre: la zona de la mesa o, si no, la nota corta. */
  note(barber: PickableBarber): string | null {
    const zone = typeof barber.zone === 'string' ? barber.zone : barber.zone?.name;

    return zone || barber.description;
  }

  /** Inicial para los barberos que aún no tienen foto. */
  initial(name: string): string {
    return name.trim().charAt(0).toUpperCase();
  }
}
