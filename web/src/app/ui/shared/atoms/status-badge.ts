import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { BookingStatus } from '../../../core/domain/bookings/bookings.models';
import { STATUS_LABELS } from '../../../common/labels';

/** Fondo tenue, texto y punto de cada estado. */
const TONE: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  CONFIRMED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-red-50 text-red-700',
  COMPLETED: 'bg-primary-50 text-primary-700',
  NO_SHOW: 'bg-ink-50 text-ink-400',
};

/**
 * Estado de una reserva: un punto y la palabra, como en la app del teléfono.
 * El texto sale de `status.<STATUS>`; el color nunca va solo.
 */
@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap"
      [class]="tone()"
    >
      <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true"></span>
      {{ statusLabels[status()] }}
    </span>
  `,
})
export class StatusBadge {
  protected readonly statusLabels = STATUS_LABELS;
  readonly status = input.required<BookingStatus>();
  protected readonly tone = computed(() => TONE[this.status()]);
}
