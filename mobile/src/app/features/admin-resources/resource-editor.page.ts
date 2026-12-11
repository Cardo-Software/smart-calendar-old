import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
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
  IonNote,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  NavController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cameraOutline,
  chevronBackOutline,
  trashOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import type { PortfolioItem, ScheduleEntry } from '../../api/public-business.types';
import { ResourcesApi } from '../../api/resources.api';
import type { ResourceDetail, ResourceKind } from '../../api/resources.types';
import { ServicesApi } from '../../api/services.api';
import type { Service } from '../../api/services.types';
import { SessionService } from '../../core/services/session.service';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { businessVertical } from '../../shared/utils/business-verticals';
import { fileToCompressedDataUrl } from '../../shared/utils/image-file';
import { initials } from '../../shared/utils/initials';
import { formatPrice } from '../../shared/utils/money';
import { CapacityStepperComponent } from '../../shared/components/capacity-stepper.component';
import { PortfolioEditorComponent } from './components/portfolio-editor.component';
import { ScheduleEditorComponent } from './components/schedule-editor.component';

/**
 * Todo lo que el negocio define de un recurso: quién es, cuándo trabaja, qué
 * servicios del catálogo ofrece y qué ha hecho. Son cuatro cosas distintas
 * que se guardan por separado —cada una con su botón— para que tocar el
 * horario no obligue a volver a subir las fotos.
 *
 * Los servicios ya no se crean aquí: el catálogo es del negocio y vive en su
 * propia pantalla. Lo que se decide en esta es cuáles de ellos da este
 * recurso, que es lo que el cliente verá al elegirlo.
 *
 * Una mesa no tiene ficha: se edita en una hoja sobre la lista de mesas.
 * Si se llega aquí con una (un enlace viejo), se la manda allí.
 *
 * Escribir es del dueño; el personal lo lee.
 */
@Component({
  selector: 'app-resource-editor',
  imports: [
    ReactiveFormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonNote,
    IonSpinner,
    IonTitle,
    IonToast,
    IonToolbar,
    CapacityStepperComponent,
    PortfolioEditorComponent,
    ScheduleEditorComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resource-editor.page.html',
  styleUrls: ['./resource-editor.page.scss'],
})
export class ResourceEditorPage {
  private readonly resourcesApi = inject(ResourcesApi);
  private readonly servicesApi = inject(ServicesApi);
  private readonly session = inject(SessionService);
  private readonly nav = inject(NavController);

  /** El id llega de la ruta por `withComponentInputBinding`. */
  readonly resourceId = input.required<string>();

  readonly initials = initials;
  readonly formatPrice = formatPrice;
  readonly isOwner = this.session.isOwner;

  /** Títulos y etiquetas hablan el idioma del giro: barbero, mesa, terapeuta. */
  readonly vertical = computed(() =>
    businessVertical(this.session.business()?.type),
  );

  readonly name = signal('');
  readonly kind = signal<ResourceKind>('STAFF');
  /** Una mesa o una sala dice cuántos caben; una persona, no. */
  readonly hasCapacity = computed(() => this.kind() !== 'STAFF');
  readonly photo = signal<string | null>(null);
  readonly schedule = signal<ScheduleEntry[]>([]);

  readonly portfolio = signal<PortfolioItem[]>([]);

  /** El catálogo entero del negocio, para poder marcar qué ofrece. */
  readonly catalogue = signal<Service[]>([]);
  /** Lo que ofrece ahora mismo, tal y como está marcado en pantalla. */
  readonly offeredIds = signal<string[]>([]);
  /** Lo que ofrecía cuando se cargó: con esto se sabe si hay algo que guardar. */
  private readonly savedOfferedIds = signal<string[]>([]);

  readonly isLoading = signal(true);
  readonly isLoadingServices = signal(true);
  readonly isLoadingPortfolio = signal(true);
  readonly isSavingProfile = signal(false);
  readonly isSavingSchedule = signal(false);
  readonly isSavingServices = signal(false);
  readonly isSavingPortfolio = signal(false);
  readonly isUploadingPhoto = signal(false);
  readonly isArchiving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);

  /** El botón de guardar servicios sólo aparece si algo cambió. */
  readonly hasServiceChanges = computed(() => {
    const current = [...this.offeredIds()].sort();
    const saved = [...this.savedOfferedIds()].sort();

    return (
      current.length !== saved.length ||
      current.some((id, index) => id !== saved[index])
    );
  });

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    description: new FormControl('', { nonNullable: true }),
    capacity: new FormControl<number | null>(null),
  });

  constructor() {
    addIcons({ cameraOutline, chevronBackOutline, trashOutline });

    effect(() => this.load(this.resourceId()));
  }

  /**
   * Con `NavController` y no con `Router`: navegar por URL cuenta como ir
   * hacia delante y la pantalla entra deslizándose desde la derecha, que es
   * justo lo contrario de lo que hace este botón. `navigateBack` marca la
   * dirección y la animación se reproduce al revés, como en cualquier app
   * del teléfono.
   */
  goBack(): void {
    void this.nav.navigateBack('/admin/recursos');
  }

  saveProfile(): void {
    if (this.form.invalid || this.isSavingProfile()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSavingProfile.set(true);
    this.errorMessage.set(null);

    const { name, description, capacity } = this.form.getRawValue();

    this.resourcesApi
      .update(this.resourceId(), {
        name,
        description: description || null,
        ...(this.hasCapacity() ? { capacity } : {}),
      })
      .subscribe({
        next: (resource) => {
          this.isSavingProfile.set(false);
          this.name.set(resource.name);
          this.toastMessage.set('Ficha guardada.');
        },
        error: (error: unknown) => {
          this.isSavingProfile.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** La foto se guarda sola al elegirla: no espera al botón de la ficha. */
  async changePhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || this.isUploadingPhoto()) {
      return;
    }

    this.isUploadingPhoto.set(true);
    this.errorMessage.set(null);

    let dataUrl: string;

    try {
      dataUrl = await fileToCompressedDataUrl(file);
    } catch {
      this.isUploadingPhoto.set(false);
      this.errorMessage.set('No se pudo leer la imagen. Prueba con otra foto.');
      return;
    }

    this.resourcesApi.update(this.resourceId(), { photo: dataUrl }).subscribe({
      next: () => {
        this.isUploadingPhoto.set(false);
        this.photo.set(dataUrl);
        this.toastMessage.set('Foto actualizada.');
      },
      error: (error: unknown) => {
        this.isUploadingPhoto.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  saveSchedule(entries: ScheduleEntry[]): void {
    if (this.isSavingSchedule()) {
      return;
    }

    this.isSavingSchedule.set(true);
    this.errorMessage.set(null);

    this.resourcesApi.replaceSchedule(this.resourceId(), { entries }).subscribe({
      next: (saved) => {
        this.isSavingSchedule.set(false);
        this.schedule.set(saved);
        this.toastMessage.set('Horario guardado.');
      },
      error: (error: unknown) => {
        this.isSavingSchedule.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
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

  saveServices(): void {
    if (this.isSavingServices()) {
      return;
    }

    this.isSavingServices.set(true);
    this.errorMessage.set(null);

    this.resourcesApi
      .replaceServices(this.resourceId(), { serviceIds: this.offeredIds() })
      .subscribe({
        next: (saved) => {
          this.isSavingServices.set(false);
          this.offeredIds.set(saved);
          this.savedOfferedIds.set(saved);
          this.toastMessage.set('Servicios guardados.');
        },
        error: (error: unknown) => {
          this.isSavingServices.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  savePortfolio(items: { beforePhoto: string; afterPhoto: string }[]): void {
    if (this.isSavingPortfolio()) {
      return;
    }

    this.isSavingPortfolio.set(true);
    this.errorMessage.set(null);

    this.resourcesApi
      .replacePortfolio(this.resourceId(), { items })
      .subscribe({
        next: (saved) => {
          this.isSavingPortfolio.set(false);
          this.portfolio.set(saved);
          this.toastMessage.set('Portafolio guardado.');
        },
        error: (error: unknown) => {
          this.isSavingPortfolio.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /**
   * Baja lógica: deja de ofrecerse y desaparece del escaparate, pero las
   * reservas que ya tiene detrás siguen en pie y en el historial.
   */
  archive(): void {
    if (this.isArchiving()) {
      return;
    }

    this.isArchiving.set(true);
    this.errorMessage.set(null);

    this.resourcesApi.archive(this.resourceId()).subscribe({
      next: () => {
        this.isArchiving.set(false);
        this.goBack();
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

    this.resourcesApi.get(resourceId).subscribe({
      next: (resource) => {
        this.apply(resource);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.isLoading.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });

    this.loadCatalogue();

    if (this.vertical().showsPortfolio) {
      this.loadPortfolio(resourceId);
    }
  }


  private apply(resource: ResourceDetail): void {
    if (resource.kind === 'TABLE') {
      void this.nav.navigateBack(['/admin/recursos'], {
        queryParams: { mesa: resource.id },
        replaceUrl: true,
      });
      return;
    }

    this.kind.set(resource.kind);
    this.form.controls.capacity.setValidators(
      resource.kind !== 'STAFF' ? [Validators.required, Validators.min(1)] : [],
    );
    this.form.setValue({
      name: resource.name,
      description: resource.description ?? '',
      capacity: resource.capacity,
    });
    this.name.set(resource.name);
    this.photo.set(resource.photo);
    this.schedule.set(resource.schedule);

    this.offeredIds.set([...resource.serviceIds]);
    this.savedOfferedIds.set([...resource.serviceIds]);

    if (!this.isOwner()) {
      this.form.disable({ emitEvent: false });
    }
  }

  private loadCatalogue(): void {
    this.isLoadingServices.set(true);

    this.servicesApi.list().subscribe({
      next: (services) => {
        this.catalogue.set(services);
        this.isLoadingServices.set(false);
      },
      error: (error: unknown) => {
        this.isLoadingServices.set(false);
        this.errorMessage.set(apiErrorMessage(error));
      },
    });
  }

  private loadPortfolio(resourceId: string): void {
    this.isLoadingPortfolio.set(true);

    this.resourcesApi.portfolio(resourceId).subscribe({
      next: (items) => {
        this.portfolio.set(items);
        this.isLoadingPortfolio.set(false);
      },
      error: () => {
        this.portfolio.set([]);
        this.isLoadingPortfolio.set(false);
      },
    });
  }
}
