import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { BookingStatus } from '../../api/bookings.types';

const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  CANCELLED: 'Cancelada',
  // Los pone el mostrador cuando la cita ya pasó: el cliente sólo los lee.
  COMPLETED: 'Atendida',
  NO_SHOW: 'No asistió',
};

/**
 * El estado de una cita, con el mismo criterio de color que la web. Lo usan
 * tanto las citas del cliente como la agenda del negocio.
 */
@Component({
  selector: 'app-status-tag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './status-tag.component.html',
  styleUrls: ['./status-tag.component.scss'],
})
export class StatusTagComponent {
  readonly status = input.required<BookingStatus>();

  readonly label = computed(() => STATUS_LABELS[this.status()]);
  readonly modifier = computed(() => this.status().toLowerCase());
}
