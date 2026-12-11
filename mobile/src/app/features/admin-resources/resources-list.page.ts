import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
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
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonModal,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  type SegmentCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, chevronForwardOutline } from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { FloorPlansApi } from '../../api/floor-plans.api';
import type { FloorPlan } from '../../api/floor-plans.types';
import { ResourcesApi } from '../../api/resources.api';
import type { Resource } from '../../api/resources.types';
import { TableZonesApi } from '../../api/table-zones.api';
import type { TableZone } from '../../api/table-zones.types';
import { SessionService } from '../../core/services/session.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import {
  VERTICAL_ICONS,
  businessVertical,
} from '../../shared/utils/business-verticals';
import { initials } from '../../shared/utils/initials';
import { isUuid } from '../../shared/utils/uuid';
import { CapacityStepperComponent } from '../../shared/components/capacity-stepper.component';
import { FloorPlanViewComponent } from './components/floor-plan-view.component';
import { TableSheetComponent } from './components/table-sheet.component';
import { ZonePickerComponent } from './components/zone-picker.component';

/**
 * Los recursos del negocio: quién atiende —o qué mesa, o qué sala— y la
 * puerta a cada ficha. Dar de alta y retirar son del dueño; el personal mira.
 *
 * Una mesa no tiene ficha propia: se edita en una hoja encima de la lista,
 * sin perderla de vista. `?mesa=<id>` abre esa hoja al llegar.
 */
@Component({
  selector: 'app-admin-resources',
  imports: [
    ReactiveFormsModule,
    CapacityStepperComponent,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonModal,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToast,
    IonToolbar,
    EmptyStateComponent,
    FloorPlanViewComponent,
    SkeletonComponent,
    TableSheetComponent,
    ZonePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resources-list.page.html',
  styleUrls: ['./resources-list.page.scss'],
})
export class ResourcesListPage {
  private readonly resourcesApi = inject(ResourcesApi);
  private readonly zonesApi = inject(TableZonesApi);
  private readonly floorPlansApi = inject(FloorPlansApi);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly initials = initials;
  readonly isOwner = this.session.isOwner;

  /** Títulos y textos hablan el idioma del giro: barberos, mesas, terapeutas. */
  readonly vertical = computed(() =>
    businessVertical(this.session.business()?.type),
  );

  /** Una mesa no se da de alta sin saber cuántos caben: lo exige el backend. */
  readonly asksCapacity = computed(
    () => this.vertical().resourceKind !== 'STAFF',
  );

  /** Una mesa va en una zona; los demás llevan una nota escrita. */
  readonly asksZone = computed(() => this.vertical().resourceKind === 'TABLE');
  readonly zones = signal<TableZone[]>([]);
  readonly zoneId = signal<string | null>(null);

  readonly resourceManyLower = computed(() =>
    this.vertical().resourceMany.toLowerCase(),
  );

  /** Lo que queda por hacer tras el alta, según lo que tenga sentido en el giro. */
  readonly createHint = computed(() => {
    const vertical = this.vertical();

    if (vertical.resourceKind === 'TABLE') {
      const zone = this.zones().find((item) => item.id === this.zoneId());

      return zone?.hours
        ? `Tomará el horario de ${zone.name}. Después podrás decirle qué servicios ofrece.`
        : 'Tomará el horario del restaurante. Después podrás decirle qué servicios ofrece.';
    }

    return vertical.showsPortfolio
      ? 'Después podrás ponerle horario, decirle qué servicios ofrece y subir fotos de su trabajo.'
      : 'Después podrás ponerle horario y decirle qué servicios ofrece.';
  });

  /**
   * Un restaurante ve sus mesas en lista o sobre el plano. El plano sólo se
   * mira: se arma en la web.
   */
  readonly view = signal<'lista' | 'plano'>('lista');
  readonly plans = signal<FloorPlan[] | null>(null);
  readonly plansError = signal<string | null>(null);

  readonly resources = signal<Resource[]>([]);
  readonly isLoading = signal(true);
  /** Ya se pintó la lista una vez: los refrescos la dejan a la vista. */
  private hasLoaded = false;
  readonly isCreating = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly toastMessage = signal<string | null>(null);

  /** La mesa abierta en la hoja. Se queda hasta que la hoja termina de irse. */
  readonly tableId = signal<string | null>(null);
  readonly isTableOpen = signal(false);
  /** Pidió ir al horario: se navega cuando la hoja ya se fue. */
  private goesToOpeningHours = false;
  private readonly queryParams = toSignal(this.route.queryParamMap);

  /**
   * El recién creado, para abrir su ficha cuando la hoja termine de cerrarse.
   * Si se navegara antes, Ionic dejaría de refrescar esta pantalla al taparla
   * y la hoja se quedaría encima de la ficha con el botón cargando.
   */
  private createdResource: Resource | null = null;

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    /** Bajo el nombre: la especialidad, la nota corta, lo que sea. */
    description: new FormControl('', { nonNullable: true }),
    /** Sólo mesas y salas; sus validadores se ponen al abrir la hoja. */
    capacity: new FormControl<number | null>(null),
  });

  constructor() {
    addIcons({
      ...VERTICAL_ICONS,
      addOutline,
      chevronForwardOutline,
    });

    // Con esta versión de Angular, Ionic no llega a llamar a ionViewWillEnter.
    this.load();

    // Un enlace a una mesa (la ficha antigua, un aviso) llega como `?mesa=`.
    // Si no es un id se quita de la URL sin abrir nada.
    effect(() => {
      const tableId = this.queryParams()?.get('mesa');

      if (tableId) {
        untracked(() => {
          if (isUuid(tableId)) {
            this.openTable(tableId);
          }
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { mesa: null },
            replaceUrl: true,
          });
        });
      }
    });
  }

  ionViewWillEnter(): void {
    this.load();
  }

  /** Una mesa se abre en la hoja; quien atiende, en su ficha. */
  openResource(resource: Resource): void {
    if (resource.kind === 'TABLE') {
      this.openTable(resource.id);
      return;
    }

    void this.router.navigate(['/admin/recursos', resource.id]);
  }

  openTable(tableId: string): void {
    this.tableId.set(tableId);
    this.isTableOpen.set(true);
  }

  closeTable(): void {
    this.isTableOpen.set(false);
  }

  onTableSaved(name: string): void {
    this.toastMessage.set(`${name} guardada.`);
    this.closeTable();
    this.load();
  }

  onTableArchived(name: string): void {
    this.toastMessage.set(`${name} se dio de baja.`);
    this.closeTable();
    this.load();
  }

  changeView(event: SegmentCustomEvent): void {
    const view = event.detail.value === 'plano' ? 'plano' : 'lista';
    this.view.set(view);

    if (view === 'plano') {
      this.loadPlans();
    }
  }

  openOpeningHours(): void {
    this.goesToOpeningHours = true;
    this.closeTable();
  }

  /** La hoja ya se fue: se suelta la mesa y, si lo pidió, se va al horario. */
  onTableDismissed(): void {
    this.isTableOpen.set(false);
    this.tableId.set(null);

    if (this.goesToOpeningHours) {
      this.goesToOpeningHours = false;
      void this.router.navigateByUrl('/admin/negocio/horario');
    }
  }

  openCreate(): void {
    this.form.reset({ name: '', description: '', capacity: null });
    this.zoneId.set(null);

    if (this.asksZone()) {
      this.zonesApi.list().subscribe({
        next: (zones) => this.zones.set(zones),
        // Sin la lista se puede crear igual, sin zona.
        error: () => this.zones.set([]),
      });
    }

    const capacity = this.form.controls.capacity;
    capacity.setValidators(
      this.asksCapacity() ? [Validators.required, Validators.min(1)] : [],
    );
    capacity.updateValueAndValidity();

    this.errorMessage.set(null);
    this.isCreating.set(true);
  }

  /** El aviso va bajo el stepper, y sólo cuando ya se intentó guardar. */
  isCapacityMissing(): boolean {
    const capacity = this.form.controls.capacity;

    return capacity.invalid && capacity.touched;
  }

  /** Creada desde el selector: se suma a la lista, en su sitio por nombre. */
  addZone(zone: TableZone): void {
    this.zones.update((zones) =>
      [...zones, zone].sort((a, b) => a.name.localeCompare(b.name, 'es')),
    );
  }

  closeCreate(): void {
    this.isCreating.set(false);
  }

  /** La hoja ya está fuera de la pantalla: ahora sí se puede navegar. */
  onCreateDismissed(): void {
    this.isCreating.set(false);

    const resource = this.createdResource;
    this.createdResource = null;

    if (resource) {
      this.openResource(resource);
    }
  }

  /**
   * Nace sin horario y sin servicios asignados, así que se entra directamente
   * a su ficha: sin esas dos cosas todavía no se puede agendar con él. Una
   * mesa sí trae horario: el del restaurante, copiado de otra mesa.
   */
  submit(): void {
    if (this.form.invalid || this.isSaving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);

    const { name, description, capacity } = this.form.getRawValue();

    this.resourcesApi
      .create({
        name,
        description: this.asksZone() ? null : description || null,
        ...(this.asksCapacity() ? { capacity } : {}),
        ...(this.asksZone() ? { zoneId: this.zoneId() } : {}),
      })
      .subscribe({
        next: (resource) => {
          this.isSaving.set(false);
          this.toastMessage.set(
            this.asksCapacity()
              ? `${resource.name} ya está en el salón.`
              : `${resource.name} se unió al equipo.`,
          );
          this.createdResource = resource;
          this.isCreating.set(false);
        },
        error: (error: unknown) => {
          this.isSaving.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        },
      });
  }

  /** Al volver a pedirlo, el plano anterior se queda a la vista mientras llega. */
  private loadPlans(): void {
    this.plansError.set(null);

    this.floorPlansApi.list().subscribe({
      next: (plans) => this.plans.set(plans),
      error: (error: unknown) => this.plansError.set(apiErrorMessage(error)),
    });
  }

  private load(): void {
    // El esqueleto sólo la primera vez: al volver a pedir tras guardar, la
    // lista se queda a la vista y sólo cambia lo que cambió.
    if (!this.hasLoaded) {
      this.isLoading.set(true);
    }

    // Con el plano a la vista, una mesa editada o dada de baja se ve ahí también.
    if (this.view() === 'plano') {
      this.loadPlans();
    }

    this.resourcesApi.list().subscribe({
      next: (resources) => {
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
