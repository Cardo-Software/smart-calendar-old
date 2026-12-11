import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonModal,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  NavController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  chevronBackOutline,
  pricetagsOutline,
  trashOutline,
} from 'ionicons/icons';
import { forkJoin } from 'rxjs';

import { apiErrorMessage } from '../../api/api-error.types';
import { ResourcesApi } from '../../api/resources.api';
import type { Resource } from '../../api/resources.types';
import { ServicesApi } from '../../api/services.api';
import type { Service } from '../../api/services.types';
import { SessionService } from '../../core/services/session.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { MAX_PRICE_PESOS, formatPrice } from '../../shared/utils/money';

/** Lo que el backend acota: de cinco minutos a ocho horas. */
const MIN_DURATION = 5;
const MAX_DURATION = 480;

/**
 * El catálogo del negocio.
 *
 * Un servicio ya no es de nadie en particular: es del negocio, y lo que se
 * decide aquí es quién lo ofrece. Un servicio que no ofrece nadie no se puede
 * reservar, así que la lista lo dice en vez de dejarlo pasar en silencio.
 *
 * Alta, cambio y baja son del dueño; el personal lo lee.
 */
@Component({
  selector: 'app-admin-services',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonModal,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToast,
    IonToolbar,
    EmptyStateComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-services.page.html',
  styleUrls: ['./admin-services.page.scss'],
})
export class AdminServicesPage {
  private readonly servicesApi = inject(ServicesApi);
  private readonly resourcesApi = inject(ResourcesApi);
  private readonly session = inject(SessionService);
  private readonly nav = inject(NavController);

  readonly isOwner = this.session.isOwner;
  readonly maxPrice = MAX_PRICE_PESOS;
  readonly formatPrice = formatPrice;

  readonly services = signal<Service[]>([]);
  readonly resources = signal<Resource[]>([]);
  readonly isLoading = signal(true);
  /** Ya se pintó la lista una vez: los refrescos la dejan a la vista. */
  private hasLoaded = false;
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);

  /** El servicio que se está editando; `null` cuando el alta es nueva. */
  readonly editing = signal<Service | null>(null);
  readonly isEditorOpen = signal(false);

  /** A quién se le ha marcado que lo ofrece, dentro de la hoja. */
  readonly pickedResourceIds = signal<string[]>([]);

  readonly editorTitle = computed(() =>
    this.editing() ? 'Editar servicio' : 'Nuevo servicio',
  );

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    durationMinutes: new FormControl(30, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.min(MIN_DURATION),
        Validators.max(MAX_DURATION),
      ],
    }),
    /** Vacío es "sin precio anunciado", que no es lo mismo que cero. */
    price: new FormControl<number | null>(null, {
      validators: [Validators.min(0), Validators.max(MAX_PRICE_PESOS)],
    }),
  });

  constructor() {
    addIcons({
      addOutline,
      chevronBackOutline,
      pricetagsOutline,
      trashOutline,
    });
    this.load();
  }

  ionViewWillEnter(): void {
    this.load();
  }

  /** Quiénes ofrecen este servicio, por nombre, para la lista. */
  offeredBy(service: Service): string {
    return this.resources()
      .filter((resource) => service.resourceIds.includes(resource.id))
      .map((resource) => resource.name)
      .join(', ');
  }

  goBack(): void {
    void this.nav.navigateBack('/admin/negocio');
  }

  openNew(): void {
    this.editing.set(null);
    this.form.reset({ name: '', durationMinutes: 30, price: null });
    this.pickedResourceIds.set([]);
    this.errorMessage.set(null);
    this.isEditorOpen.set(true);
  }

  openEdit(service: Service): void {
    this.editing.set(service);
    this.form.setValue({
      name: service.name,
      durationMinutes: service.durationMinutes,
      price: service.price,
    });
    this.pickedResourceIds.set([...service.resourceIds]);
    this.errorMessage.set(null);
    this.isEditorOpen.set(true);
  }

  closeEditor(): void {
    this.isEditorOpen.set(false);
  }

  isPicked(resourceId: string): boolean {
    return this.pickedResourceIds().includes(resourceId);
  }

  togglePicked(resourceId: string): void {
    this.pickedResourceIds.update((current) =>
      current.includes(resourceId)
        ? current.filter((id) => id !== resourceId)
        : [...current, resourceId],
    );
  }

  save(): void {
    if (this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const { name, durationMinutes, price } = this.form.getRawValue();
    const resourceIds = this.pickedResourceIds();
    const current = this.editing();
    const payload = {
      name,
      durationMinutes,
      price: price ?? null,
      resourceIds,
    };

    const request = current
      ? this.servicesApi.update(current.id, payload)
      : this.servicesApi.create(payload);

    request.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.isEditorOpen.set(false);
        this.toastMessage.set(
          current ? 'Servicio guardado.' : 'Servicio creado.',
        );
        this.load();
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  /**
   * Baja lógica: el backend lo archiva y lo quita del escaparate, pero las
   * reservas que ya lo llevan lo siguen enseñando.
   */
  archive(service: Service): void {
    if (this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    this.servicesApi.archive(service.id).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.isEditorOpen.set(false);
        this.toastMessage.set('Servicio retirado del catálogo.');
        this.load();
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private load(): void {
    // El esqueleto sólo la primera vez: al volver a pedir tras guardar, la
    // lista se queda a la vista y sólo cambia lo que cambió.
    if (!this.hasLoaded) {
      this.isLoading.set(true);
    }

    // Los recursos hacen falta para decir quién ofrece qué, así que van en la
    // misma ida: sin ellos la lista no se puede pintar entera.
    forkJoin({
      services: this.servicesApi.list(),
      resources: this.resourcesApi.list(),
    }).subscribe({
      next: ({ services, resources }) => {
        this.services.set(services);
        this.resources.set(resources);
        this.hasLoaded = true;
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }
}
