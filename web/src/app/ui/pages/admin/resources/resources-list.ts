import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { isUuid } from '../../../../common/validation';
import { resourceLabel } from '../../../../core/domain/business/vertical.presets';
import { AuthStore } from '../../../../data/auth/auth.store';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { ResourcesService } from '../../../../data/resources/resources.service';
import { AvatarInitials, EmptyState, Skeleton } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import { KIND_LABELS } from '../../../../common/labels';
import { TableZonesStore } from '../../../../data/resources/table-zones.store';
import { FloorPlanEditor } from './floor-plan-editor';
import { TableDialog } from './table-dialog';
import { ZonePicker } from './zone-picker';

/**
 * Lista de recursos (profesionales/mesas) con alta rápida. Una mesa no tiene
 * ficha propia: se edita en un diálogo sobre la lista, que se abre con
 * `?mesa=<id>` para que el enlace se pueda compartir y «atrás» lo cierre.
 * Un restaurante también ve sus mesas en el plano (`?vista=plano`).
 */
@Component({
  selector: 'app-resources-list',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    AvatarInitials,
    EmptyState,
    Skeleton,
    PageHeader,
    TableDialog,
    ZonePicker,
    FloorPlanEditor,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resources-list.html',
})
export class ResourcesListPage {
  private readonly api = inject(ResourcesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly auth = inject(AuthStore);
  protected readonly catalog = inject(CatalogStore);
  private readonly zones = inject(TableZonesStore);

  protected readonly createOpen = signal(false);
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly zoneId = signal<string | null>(null);
  protected readonly capacity = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly kindLabels = KIND_LABELS;
  private readonly queryParams = toSignal(this.route.queryParamMap);
  /** La mesa abierta en el diálogo, si la hay. Un `?mesa=` que no es un id se ignora. */
  protected readonly openTableId = computed(() => {
    const id = this.queryParams()?.get('mesa');
    return isUuid(id) ? id : null;
  });
  private readonly planEditor = viewChild(FloorPlanEditor);
  /** Sólo un restaurante (mesas) tiene plano. */
  protected readonly hasPlan = computed(() => this.auth.vertical()?.resourceKind === 'TABLE');
  protected readonly showPlan = computed(
    () => this.hasPlan() && this.queryParams()?.get('vista') === 'plano',
  );
  protected readonly labelOne = computed(() =>
    resourceLabel(this.auth.business()?.type ?? 'OTHER', false),
  );
  protected readonly labelMany = computed(() =>
    resourceLabel(this.auth.business()?.type ?? 'OTHER', true),
  );
  protected readonly isTable = computed(() => this.auth.vertical()?.resourceKind !== 'STAFF');
  protected readonly errorKey = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });
  /** De quién toma el horario la mesa nueva: de su zona, si tiene uno, o del restaurante. */
  protected readonly scheduleNote = computed(() => {
    const zone = this.zones.zones()?.find((item) => item.id === this.zoneId());

    return zone?.hours
      ? `Abrirá en el horario de ${zone.name}.`
      : 'Abrirá en el horario del restaurante.';
  });
  protected readonly canSubmit = computed(
    () => this.name().trim().length >= 2 && (!this.isTable() || !!this.capacity()) && !this.busy(),
  );

  constructor() {
    this.catalog.ensureLoaded();
  }

  /** Salir de la página (o del plano) con cambios sin guardar pregunta antes. */
  canLeave(): Promise<boolean> {
    return this.planEditor()?.confirmLeave() ?? Promise.resolve(true);
  }

  protected async setView(view: 'lista' | 'plano'): Promise<void> {
    if (view === 'lista' && !(await this.canLeave())) return;

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { vista: view === 'plano' ? 'plano' : null },
      queryParamsHandling: 'merge',
    });
  }

  protected closeTable(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mesa: null },
      queryParamsHandling: 'merge',
    });
  }

  protected openCreate(): void {
    this.name.set('');
    this.description.set('');
    // Desde el plano, la mesa nueva va en la zona de la pestaña abierta.
    this.zoneId.set(this.showPlan() ? (this.planEditor()?.activeZoneId() ?? null) : null);
    this.capacity.set(null);
    this.error.set(null);
    this.createOpen.set(true);
  }

  protected create(): void {
    if (!this.canSubmit()) return;

    this.busy.set(true);
    this.error.set(null);

    this.api
      .create({
        name: this.name().trim(),
        description: this.isTable() ? null : this.description().trim() || null,
        capacity: this.isTable() ? this.capacity() : undefined,
        zoneId: this.isTable() ? this.zoneId() : undefined,
      })
      .subscribe({
        next: (created) => {
          this.busy.set(false);
          this.createOpen.set(false);
          // Antes de recargar: el plano la coloca sola cuando le llegue.
          if (this.showPlan()) this.planEditor()?.placeWhenLoaded(created.id);
          this.catalog.invalidate();
          if (this.isTable()) this.zones.reload();
        },
        error: (error: ApiError) => {
          this.error.set(error);
          this.busy.set(false);
        },
      });
  }
}
