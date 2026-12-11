import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Booking } from '../../../api/bookings.types';
import { StatusTagComponent } from '../../../shared/components/status-tag.component';

/**
 * Una cita del día vista desde el mostrador. Manda la hora, porque es lo que
 * ordena la lista, y después el cliente: el recurso ya sale del filtro de
 * arriba, pero se repite abajo cuando se está mirando la agenda de todos.
 */
@Component({
  selector: 'app-agenda-card',
  imports: [StatusTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './agenda-card.component.html',
  styleUrls: ['./agenda-card.component.scss'],
})
export class AgendaCardComponent {
  readonly appointment = input.required<Booking>();
  readonly opened = output<Booking>();
}
