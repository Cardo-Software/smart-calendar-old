import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

import type { AvailabilitySlot } from '../../../core/domain/bookings/bookings.models';

/** Rejilla de horas disponibles; emite la hora "HH:MM" elegida. */
@Component({
  selector: 'app-time-slot-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
      @for (slot of slots(); track slot.startTime) {
        <button
          type="button"
          class="sc-chip cursor-pointer py-2 text-sm font-semibold"
          [class.sc-chip-active]="slot.startTime === selected()"
          [attr.aria-pressed]="slot.startTime === selected()"
          (click)="selected.set(slot.startTime)"
        >
          {{ slot.startTime }}
        </button>
      }
    </div>
  `,
})
export class TimeSlotGrid {
  readonly slots = input.required<readonly AvailabilitySlot[]>();
  readonly selected = model<string | null>(null);
}
