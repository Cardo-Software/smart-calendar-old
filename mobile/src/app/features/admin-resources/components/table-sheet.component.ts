import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  IonAlert,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  type AlertButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronForwardOutline, timeOutline } from 'ionicons/icons';
import { forkJoin, type Observable } from 'rxjs';

import { apiErrorMessage } from '../../../api/api-error.types';
import { BusinessApi } from '../../../api/business.api';
import type { OpeningHours } from '../../../api/business.types';
import { ResourcesApi } from '../../../api/resources.api';
import { ServicesApi } from '../../../api/services.api';
import type { Service } from '../../../api/services.types';
import { TableZonesApi } from '../../../api/table-zones.api';
import type { TableZone } from '../../../api/table-zones.types';
import { SessionService } from '../../../core/services/session.service';
import { SkeletonComponent } from '../../../shared/components/skeleton.component';
import { formatPrice } from '../../../shared/utils/money';
import { openingHoursSummary } from '../../../shared/utils/opening-hours';
import { CapacityStepperComponent } from '../../../shared/components/capacity-stepper.component';
import { ZonePickerComponent } from './zone-picker.component';

/** Los datos de la ficha tal como se mandan, para saber si algo cambió. */
interface TableDraft {
  name: string;
  zoneId: string | null;
  capacity: number | null;
}

/**
 * Una mesa se ve y se edita sin salir de la lista: su nombre, su zona,
 * cuántos caben y qué servicios ofrece, con un solo «Guardar». El horario
 * no es suyo —abre cuando abre su zona, si la zona tiene horario, o el
 * restaurante—, así que aquí sólo se lee y se ofrece ir a cambiarlo.
 *
 * Vive dentro de un `ion-modal` de la lista; ella lo abre y lo cierra.
 */
@Component({
  selector: 'app-table-sheet',
  imports: [
    ReactiveFormsModule,
    IonAlert,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToolbar,
    CapacityStepperComponent,
    SkeletonComponent,
    ZonePickerComponent,
  ],
  // Dentro de un `ion-modal`, la cabecera y el contenido sólo se reparten la
  // altura si el elemento que los envuelve es una página de Ionic.
  host: { class: 'ion-page' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './table-sheet.component.html',
  styleUrls: ['./table-sheet.component.scss'],
})
export class TableSheetComponent {
  private readonly resourcesApi = inject(ResourcesApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly businessApi = inject(BusinessApi);
  private readonly zonesApi = inject(TableZonesApi);
  private readonly session = inject(SessionService);

  readonly resourceId = input.required<string>();

  /** Cerrar sin guardar. */
  readonly closed = output<void>();
  /** Guardada: el nombre, para el aviso. */
  readonly saved = output<string>();
  /** Dada de baja: el nombre, para el aviso. */
  readonly archived = output<string>();
  /** Ir al horario del restaurante y sus zonas, que es donde se cambia. */
  readonly openHours = output<void>();

  readonly isOwner = this.session.isOwner;
  readonly formatPrice = formatPrice;

  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly isArchiving = signal(false);
  readonly isArchiveAlertOpen = signal(false);
  readonly errorMessage = signal<string | null>(null);
  /** La mesa no se pudo leer: la hoja enseña sólo esto, sin Guardar ni baja. */
  readonly loadErrorMessage = signal<string | null>(null);

  readonly title = signal('Mesa');
  readonly zones = signal<TableZone[]>([]);
  readonly zoneId = signal<string | null>(null);
  private readonly restaurantHours = signal<OpeningHours | null>(null);
  readonly catalogue = signal<Service[]>([]);
  readonly offeredIds = signal<string[]>([]);
  private readonly savedOfferedIds = signal<string[]>([]);
  private readonly savedDraft = signal<TableDraft | null>(null);

  /** La zona elegida, si tiene horario propio: entonces manda el suyo. */
  private readonly zoneWithHours = computed(
    () =>
      this.zones().find((zone) => zone.id === this.zoneId() && zone.hours) ??
      null,
  );

  /** De quién es el horario que tendrá, con la zona elegida aunque no se guarde. */
  readonly hoursOwner = computed(() => {
    const zone = this.zoneWithHours();
    return zone ? `El de ${zone.name}` : 'El del restaurante';
  });

  readonly hours = computed(() => {
    const own = this.zoneWithHours()?.hours;

    if (own) {
      return openingHoursSummary(own.weekdays, own.opensAt, own.closesAt);
    }

    const restaurant = this.restaurantHours();

    return restaurant?.opensAt && restaurant.closesAt
      ? openingHoursSummary(
          restaurant.weekdays,
          restaurant.opensAt,
          restaurant.closesAt,
        )
      : 'Todavía no tiene horario.';
  });

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    capacity: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(1),
    ]),
  });

  private readonly draft = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  readonly hasProfileChanges = computed(() => {
    const saved = this.savedDraft();
    return !!saved && JSON.stringify(this.toDraft()) !== JSON.stringify(saved);
  });

  readonly hasServiceChanges = computed(
    () =>
      JSON.stringify([...this.offeredIds()].sort()) !==
      JSON.stringify([...this.savedOfferedIds()].sort()),
  );

  readonly canSave = computed(
    () =>
      this.isOwner() &&
      !this.loadErrorMessage() &&
      !this.isSaving() &&
      (this.hasProfileChanges() || this.hasServiceChanges()),
  );

  readonly archiveButtons: AlertButton[] = [
    { text: 'Cancelar', role: 'cancel' },
    {
      text: 'Dar de baja',
      role: 'destructive',
      handler: () => this.archive(),
    },
  ];

  constructor() {
    addIcons({ chevronForwardOutline, timeOutline });

    effect(() => {
      const resourceId = this.resourceId();
      untracked(() => this.load(resourceId));
    });
  }

  /** Creada desde el selector: se suma a la lista, en su sitio por nombre. */
  addZone(zone: TableZone): void {
    this.zones.update((zones) =>
      [...zones, zone].sort((a, b) => a.name.localeCompare(b.name, 'es')),
    );
  }

  isOffered(serviceId: string): boolean {
    return this.offeredIds().includes(serviceId);
  }

  toggleOffered(serviceId: string): void {
    if (!this.isOwner()) {
      return;
    }

    this.offeredIds.update((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId],
    );
  }

  /** Un solo botón guarda la ficha y los servicios: lo que haya cambiado. */
  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.canSave()) {
      return;
    }

    const id = this.resourceId();
    const draft = this.toDraft();
    const requests: Observable<unknown>[] = [];

    if (this.hasProfileChanges()) {
      requests.push(
        this.resourcesApi.update(id, {
          name: draft.name,
          zoneId: draft.zoneId,
          capacity: draft.capacity,
        }),
      );
    }

    if (this.hasServiceChanges()) {
      requests.push(
        this.resourcesApi.replaceServices(id, {
          serviceIds: this.offeredIds(),
        }),
      );
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    forkJoin(requests).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.saved.emit(draft.name);
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private archive(): void {
    if (this.isArchiving() || this.loadErrorMessage()) {
      return;
    }

    this.isArchiving.set(true);
    this.errorMessage.set(null);

    this.resourcesApi.archive(this.resourceId()).subscribe({
      next: () => {
        this.isArchiving.set(false);
        this.archived.emit(this.title());
      },
      error: (error: unknown) => {
        this.isArchiving.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private load(resourceId: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.loadErrorMessage.set(null);

    forkJoin({
      table: this.resourcesApi.get(resourceId),
      catalogue: this.servicesApi.list(),
      zones: this.zonesApi.list(),
      restaurantHours: this.businessApi.openingHours(),
    }).subscribe({
      next: ({ table, catalogue, zones, restaurantHours }) => {
        this.title.set(table.name);
        this.zones.set(zones);
        this.zoneId.set(table.zone?.id ?? null);
        this.restaurantHours.set(restaurantHours);
        this.catalogue.set(catalogue);
        this.offeredIds.set([...table.serviceIds]);
        this.savedOfferedIds.set([...table.serviceIds]);
        this.form.reset({
          name: table.name,
          capacity: table.capacity,
        });
        this.savedDraft.set(this.toDraft());

        if (!this.isOwner()) {
          this.form.disable({ emitEvent: false });
        }

        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.loadErrorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /** Recortado, como se guarda: un espacio de más no cuenta como cambio. */
  private toDraft(): TableDraft {
    this.draft();
    const { name, capacity } = this.form.getRawValue();

    return {
      name: name.trim(),
      zoneId: this.zoneId(),
      capacity,
    };
  }
}
