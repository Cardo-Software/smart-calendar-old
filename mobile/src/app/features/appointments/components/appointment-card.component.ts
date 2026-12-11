import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { starOutline } from 'ionicons/icons';

import type { Booking } from '../../../api/bookings.types';
import { StatusTagComponent } from '../../../shared/components/status-tag.component';
import { formatShortMonth } from '../../../shared/utils/calendar-day';
import { formatPrice } from '../../../shared/utils/money';

/**
 * Una cita en la lista: lo justo para reconocerla y abrir su detalle. La
 * encabeza el día, como la hoja de un calendario, que es lo que se busca al
 * recorrer la lista —la agenda del negocio hace lo mismo con la hora—.
 */
@Component({
  selector: 'app-appointment-card',
  imports: [IonIcon, StatusTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointment-card.component.html',
  styleUrls: ['./appointment-card.component.scss'],
})
export class AppointmentCardComponent {
  readonly appointment = input.required<Booking>();
  /** Terminada, confirmada y sin calificar: se le puede pedir reseña. */
  readonly canReview = input(false);
  /** Día ya escrito en largo por la página, que es quien sabe formatearlo. */
  readonly readableDate = input.required<string>();
  readonly opened = output<Booking>();

  /** "15", de un YYYY-MM-DD: se parte a mano, sin pasar por zona horaria. */
  readonly dayOfMonth = computed(() =>
    Number(this.appointment().date.split('-')[2]),
  );
  readonly month = computed(() => formatShortMonth(this.appointment().date));

  /** El costo congelado llega en pesos; se enseña como importe. */
  readonly formatPrice = formatPrice;

  constructor() {
    addIcons({ starOutline });
  }
}
