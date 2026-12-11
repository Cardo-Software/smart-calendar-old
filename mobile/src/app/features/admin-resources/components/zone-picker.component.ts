import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import {
  IonAlert,
  IonIcon,
  IonNote,
  type AlertButton,
  type AlertInput,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../../api/api-error.types';
import { TableZonesApi } from '../../../api/table-zones.api';
import type { TableZone } from '../../../api/table-zones.types';

/**
 * La zona de una mesa: se toca una de las que ya hay o se crea otra con
 * «Nueva zona». Es opcional: «Sin zona» la quita.
 */
@Component({
  selector: 'app-zone-picker',
  imports: [IonAlert, IonIcon, IonNote],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './zone-picker.component.html',
  styleUrls: ['./zone-picker.component.scss'],
})
export class ZonePickerComponent {
  private readonly zonesApi = inject(TableZonesApi);

  /** Las zonas del restaurante; las carga quien pone el selector. */
  readonly zones = input.required<TableZone[]>();
  readonly disabled = input(false);
  /** La zona elegida; null = sin zona. */
  readonly zoneId = model<string | null>(null);
  /** Una zona recién creada, para que quien la muestra la sume a su lista. */
  readonly created = output<TableZone>();

  readonly isAlertOpen = signal(false);
  readonly isCreating = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly alertInputs: AlertInput[] = [
    {
      name: 'name',
      type: 'text',
      placeholder: 'Terraza, primer piso…',
      attributes: { maxlength: 60, autocapitalize: 'sentences' },
    },
  ];

  readonly alertButtons: AlertButton[] = [
    { text: 'Cancelar', role: 'cancel' },
    {
      text: 'Crear',
      // Sin nombre la alerta se queda abierta: no hay nada que crear.
      handler: (data: { name?: string }) => {
        const name = (data.name ?? '').trim();

        if (!name) {
          return false;
        }

        this.create(name);
        return true;
      },
    },
  ];

  constructor() {
    addIcons({ addOutline });
  }

  pick(zoneId: string | null): void {
    if (!this.disabled()) {
      this.zoneId.set(zoneId);
    }
  }

  private create(name: string): void {
    this.isCreating.set(true);
    this.errorMessage.set(null);

    this.zonesApi.create({ name, hours: null }).subscribe({
      next: (zone) => {
        this.isCreating.set(false);
        this.created.emit(zone);
        this.zoneId.set(zone.id);
      },
      error: (error: unknown) => {
        this.isCreating.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
