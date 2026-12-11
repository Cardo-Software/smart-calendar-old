import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  NavController,
  type AlertButton,
  type InputCustomEvent,
  type SelectCustomEvent,
  type ToggleCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronBackOutline, timeOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { TableZonesApi } from '../../api/table-zones.api';
import type { TableZone, ZoneHours } from '../../api/table-zones.types';
import { SessionService } from '../../core/services/session.service';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import {
  HOUR_OPTIONS,
  WEEK,
  openingHoursSummary,
} from '../../shared/utils/opening-hours';

/** Lo que se propone al darle a una zona su propio horario. */
const DEFAULT_HOURS: ZoneHours = {
  weekdays: [1, 2, 3, 4, 5, 6, 0],
  opensAt: '13:00',
  closesAt: '23:00',
};

/**
 * Una zona del restaurante: su nombre y, si se quiere, su propio horario.
 * Apagado, sus mesas abren cuando abre el restaurante; encendido, cuando
 * abre ella. Borrarla deja sus mesas sin zona.
 *
 * Escribir es del dueño; el personal lo lee.
 */
@Component({
  selector: 'app-zone-hours',
  imports: [
    IonAlert,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './zone-hours.page.html',
  styleUrls: ['./zone-hours.page.scss'],
})
export class ZoneHoursPage {
  private readonly zonesApi = inject(TableZonesApi);
  private readonly session = inject(SessionService);
  private readonly nav = inject(NavController);

  /** `:zoneId` de la ruta. */
  readonly zoneId = input.required<string>();

  readonly isOwner = this.session.isOwner;
  readonly hours = HOUR_OPTIONS;
  readonly week = WEEK;

  readonly zone = signal<TableZone | null>(null);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly isDeleteAlertOpen = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly name = signal('');
  readonly ownHours = signal(false);
  readonly weekdays = signal<number[]>([]);
  readonly opensAt = signal(DEFAULT_HOURS.opensAt);
  private readonly chosenClose = signal(DEFAULT_HOURS.closesAt);

  /** Sólo se puede cerrar después de abrir; el resto ni se ofrece. */
  readonly closingHours = computed(() =>
    HOUR_OPTIONS.filter((hour) => hour > this.opensAt()),
  );
  /** El cierre elegido, o null si al mover la apertura quedó antes de ella. */
  readonly closesAt = computed(() => {
    const close = this.chosenClose();
    return close > this.opensAt() ? close : null;
  });
  readonly summary = computed(() =>
    openingHoursSummary(this.weekdays(), this.opensAt(), this.closesAt() ?? ''),
  );
  readonly canSave = computed(
    () =>
      this.isOwner() &&
      !this.isSaving() &&
      this.name().trim().length > 0 &&
      (!this.ownHours() || this.closesAt() !== null),
  );

  readonly deleteMessage = computed(() => {
    const count = this.zone()?.tableCount ?? 0;

    if (count === 0) {
      return 'No tiene mesas.';
    }

    return count === 1
      ? 'Su mesa se queda sin zona y con el horario del restaurante.'
      : `Sus ${count} mesas se quedan sin zona y con el horario del restaurante.`;
  });

  readonly deleteButtons: AlertButton[] = [
    { text: 'Cancelar', role: 'cancel' },
    { text: 'Eliminar', role: 'destructive', handler: () => this.remove() },
  ];

  constructor() {
    addIcons({ chevronBackOutline, timeOutline });

    effect(() => {
      const zoneId = this.zoneId();
      untracked(() => this.load(zoneId));
    });
  }

  goBack(): void {
    void this.nav.navigateBack('/admin/negocio/horario');
  }

  changeName(event: InputCustomEvent): void {
    this.name.set(String(event.detail.value ?? ''));
  }

  changeOwnHours(event: ToggleCustomEvent): void {
    this.ownHours.set(event.detail.checked);
  }

  isOpen(weekday: number): boolean {
    return this.weekdays().includes(weekday);
  }

  toggleDay(weekday: number, event: ToggleCustomEvent): void {
    const open = event.detail.checked;

    this.weekdays.update((days) =>
      open
        ? [...new Set([...days, weekday])]
        : days.filter((day) => day !== weekday),
    );
  }

  changeOpensAt(event: SelectCustomEvent<string>): void {
    this.opensAt.set(event.detail.value);
  }

  changeClosesAt(event: SelectCustomEvent<string>): void {
    this.chosenClose.set(event.detail.value);
  }

  save(): void {
    const closesAt = this.closesAt();

    if (!this.canSave()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    this.zonesApi
      .update(this.zoneId(), {
        name: this.name().trim(),
        hours:
          this.ownHours() && closesAt
            ? {
                weekdays: [...this.weekdays()].sort((a, b) => a - b),
                opensAt: this.opensAt(),
                closesAt,
              }
            : null,
      })
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.goBack();
        },
        error: (error: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  private remove(): void {
    this.errorMessage.set(null);

    this.zonesApi.remove(this.zoneId()).subscribe({
      next: () => this.goBack(),
      error: (error: unknown) => this.errorMessage.set(apiErrorMessage(error)),
    });
  }

  /** No hay lectura de una sola zona: se toma de la lista, que es corta. */
  private load(zoneId: string): void {
    this.isLoading.set(true);

    this.zonesApi.list().subscribe({
      next: (zones) => {
        const zone = zones.find((item) => item.id === zoneId) ?? null;
        const shown = zone?.hours ?? DEFAULT_HOURS;

        this.zone.set(zone);
        this.name.set(zone?.name ?? '');
        this.ownHours.set(!!zone?.hours);
        this.weekdays.set([...shown.weekdays]);
        this.opensAt.set(shown.opensAt);
        this.chosenClose.set(shown.closesAt);
        this.errorMessage.set(zone ? null : 'La zona ya no existe.');
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
