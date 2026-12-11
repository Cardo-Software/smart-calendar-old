import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { timeOutline } from 'ionicons/icons';

import type { AvailabilitySlot } from '../../api/availability.types';
import { EmptyStateComponent } from './empty-state.component';
import { SkeletonComponent } from './skeleton.component';

/** Horas libres del día elegido, ya calculadas por el backend. */
@Component({
  selector: 'app-slot-picker',
  imports: [IonSpinner, EmptyStateComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './slot-picker.component.html',
  styleUrls: ['./slot-picker.component.scss'],
})
export class SlotPickerComponent {
  readonly slots = input.required<AvailabilitySlot[]>();
  readonly isLoading = input(false);
  /** Hora ya elegida, para que siga marcada al volver desde el resumen. */
  readonly selectedStartTime = input<string | null>(null);
  /**
   * Hora que se está reservando al pulsarla: lleva el indicador de espera y
   * las demás se bloquean hasta que acabe, para no reservar dos a la vez.
   */
  readonly pendingStartTime = input<string | null>(null);
  readonly selected = output<AvailabilitySlot>();

  constructor() {
    addIcons({ timeOutline });
  }
}
