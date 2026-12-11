import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToggle,
  IonToolbar,
  NavController,
  type AlertButton,
  type AlertInput,
  type SelectCustomEvent,
  type ToggleCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  chevronBackOutline,
  chevronForwardOutline,
  locationOutline,
  restaurantOutline,
  timeOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { BusinessApi } from '../../api/business.api';
import type { OpeningHours } from '../../api/business.types';
import { TableZonesApi } from '../../api/table-zones.api';
import type { TableZone } from '../../api/table-zones.types';
import { SessionService } from '../../core/services/session.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import {
  HOUR_OPTIONS,
  WEEK,
  openingHoursSummary,
} from '../../shared/utils/opening-hours';

/** Lo que se propone a un restaurante que todavía no tiene horario. */
const DEFAULT_OPENS_AT = '13:00';
const DEFAULT_CLOSES_AT = '23:00';

/**
 * El horario del restaurante: una hora de apertura, una de cierre y los días
 * que abre. Lo siguen todas las mesas salvo las de una zona con horario
 * propio; debajo están las zonas, y cada una se abre en su pantalla.
 *
 * Escribir es del dueño; el personal lo lee.
 */
@Component({
  selector: 'app-opening-hours',
  imports: [
    IonAlert,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToast,
    IonToggle,
    IonToolbar,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './opening-hours.page.html',
  styleUrls: ['./opening-hours.page.scss'],
})
export class OpeningHoursPage {
  private readonly businessApi = inject(BusinessApi);
  private readonly zonesApi = inject(TableZonesApi);
  private readonly session = inject(SessionService);
  private readonly nav = inject(NavController);
  private readonly router = inject(Router);

  readonly isOwner = this.session.isOwner;
  readonly hours = HOUR_OPTIONS;
  readonly week = WEEK;

  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);
  readonly tableCount = signal(0);
  readonly zones = signal<TableZone[]>([]);
  readonly isNewZoneAlertOpen = signal(false);

  readonly newZoneInputs: AlertInput[] = [
    {
      name: 'name',
      type: 'text',
      placeholder: 'Terraza, primer piso…',
      attributes: { maxlength: 60, autocapitalize: 'sentences' },
    },
  ];

  readonly newZoneButtons: AlertButton[] = [
    { text: 'Cancelar', role: 'cancel' },
    {
      text: 'Crear',
      // Sin nombre la alerta se queda abierta: no hay nada que crear.
      handler: (data: { name?: string }) => {
        const name = (data.name ?? '').trim();

        if (!name) {
          return false;
        }

        this.createZone(name);
        return true;
      },
    },
  ];

  readonly weekdays = signal<number[]>([]);
  readonly opensAt = signal(DEFAULT_OPENS_AT);
  private readonly chosenClose = signal(DEFAULT_CLOSES_AT);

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

  constructor() {
    addIcons({
      addOutline,
      chevronBackOutline,
      chevronForwardOutline,
      locationOutline,
      restaurantOutline,
      timeOutline,
    });

    // En el constructor y no en `ionViewWillEnter`: dentro de las pestañas
    // Ionic no siempre lo llama y la pantalla se quedaría vacía.
    this.load();
    this.loadZones();
  }

  /** Al volver de una zona: su nombre, su horario o que ya no existe. */
  ionViewWillEnter(): void {
    this.loadZones();
  }

  openZone(zone: TableZone): void {
    void this.router.navigate(['/admin/negocio/horario/zona', zone.id]);
  }

  /** «2 mesas · Abre sólo los viernes, de 18:00 a 22:00.» */
  zoneSummary(zone: TableZone): string {
    const tables =
      zone.tableCount === 1 ? '1 mesa' : `${zone.tableCount} mesas`;
    const hours = zone.hours
      ? openingHoursSummary(
          zone.hours.weekdays,
          zone.hours.opensAt,
          zone.hours.closesAt,
        )
      : 'Horario del restaurante';

    return `${tables} · ${hours}`;
  }

  goBack(): void {
    void this.nav.navigateBack('/admin/negocio');
  }

  /** A la pestaña de mesas: sin ninguna, el horario no tiene dónde guardarse. */
  goToTables(): void {
    void this.router.navigateByUrl('/admin/recursos');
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

    if (!this.isOwner() || !closesAt || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    this.businessApi
      .replaceOpeningHours({
        weekdays: [...this.weekdays()].sort((a, b) => a - b),
        opensAt: this.opensAt(),
        closesAt,
      })
      .subscribe({
        next: (hours) => {
          this.isSaving.set(false);
          this.apply(hours);
          this.toastMessage.set('Horario guardado.');
        },
        error: (error: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** Una zona nueva nace sin horario: se entra a ponérselo si se quiere. */
  private createZone(name: string): void {
    this.errorMessage.set(null);

    this.zonesApi.create({ name, hours: null }).subscribe({
      next: (zone) => {
        this.zones.update((zones) =>
          [...zones, zone].sort((a, b) => a.name.localeCompare(b.name, 'es')),
        );
        this.openZone(zone);
      },
      error: (error: unknown) => this.errorMessage.set(apiErrorMessage(error)),
    });
  }

  private loadZones(): void {
    this.zonesApi.list().subscribe({
      next: (zones) => this.zones.set(zones),
      // Sin zonas la pantalla sigue sirviendo para el horario del restaurante.
      error: () => this.zones.set([]),
    });
  }

  private load(): void {
    this.businessApi.openingHours().subscribe({
      next: (hours) => {
        this.apply(hours);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private apply(hours: OpeningHours): void {
    this.tableCount.set(hours.tableCount);
    this.weekdays.set(hours.weekdays);
    this.opensAt.set(hours.opensAt ?? DEFAULT_OPENS_AT);
    this.chosenClose.set(hours.closesAt ?? DEFAULT_CLOSES_AT);
  }
}
