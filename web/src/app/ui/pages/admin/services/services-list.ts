import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { trackChanges } from '../../../../common/track-changes';
import { resourceLabel } from '../../../../core/domain/business/vertical.presets';
import {
  LOYALTY_VISITS_MAX,
  LOYALTY_VISITS_MIN,
  type Service,
} from '../../../../core/domain/services/services.models';
import { AuthStore } from '../../../../data/auth/auth.store';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { ServicesService } from '../../../../data/services/services.service';
import { EmptyState, Skeleton } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';

/** Catálogo de servicios: alta/edición en diálogo y baja lógica. */
@Component({
  selector: 'app-services-list',
  imports: [
    CurrencyPipe,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    EmptyState,
    Skeleton,
    PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './services-list.html',
})
export class ServicesListPage {
  private readonly api = inject(ServicesService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly auth = inject(AuthStore);
  protected readonly catalog = inject(CatalogStore);

  protected readonly dialogOpen = signal(false);
  protected readonly editing = signal<Service | null>(null);
  protected readonly name = signal('');
  protected readonly duration = signal<number | null>(30);
  protected readonly price = signal<number | null>(null);
  protected readonly loyaltyOn = signal(false);
  protected readonly loyaltyVisits = signal<number | null>(5);
  protected readonly loyaltyMin = LOYALTY_VISITS_MIN;
  protected readonly loyaltyMax = LOYALTY_VISITS_MAX;
  protected readonly resourceIds = signal<string[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly labelMany = computed(() =>
    resourceLabel(this.auth.business()?.type ?? 'OTHER', true),
  );
  /** La tarjeta de sellos arranca en las barberías. */
  protected readonly loyaltyEnabled = computed(() => this.auth.business()?.type === 'BARBERSHOP');
  protected readonly errorKey = computed(() => {
    const error = this.error();
    return error ? errorMessage(error) : null;
  });
  /** Al editar, sin cambios no hay nada que guardar; al crear siempre se puede. */
  private readonly changes = trackChanges(() => ({
    ...this.payload(),
    resourceIds: [...this.resourceIds()].sort(),
  }));
  protected readonly canSubmit = computed(
    () =>
      this.name().trim().length >= 2 &&
      !!this.duration() &&
      (!this.loyaltyOn() || !!this.loyaltyVisits()) &&
      !this.busy() &&
      (!this.editing() || this.changes.dirty()),
  );

  constructor() {
    this.catalog.ensureLoaded();
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.name.set('');
    this.duration.set(30);
    this.price.set(null);
    this.loyaltyOn.set(false);
    this.loyaltyVisits.set(5);
    this.resourceIds.set((this.catalog.resources() ?? []).map((resource) => resource.id));
    this.error.set(null);
    this.dialogOpen.set(true);
  }

  protected openEdit(service: Service): void {
    this.editing.set(service);
    this.name.set(service.name);
    this.duration.set(service.durationMinutes);
    this.price.set(service.price);
    this.loyaltyOn.set(service.loyaltyVisits !== null);
    this.loyaltyVisits.set(service.loyaltyVisits ?? 5);
    this.resourceIds.set(service.resourceIds);
    this.changes.markSaved();
    this.error.set(null);
    this.dialogOpen.set(true);
  }

  protected toggleResource(resourceId: string, checked: boolean): void {
    this.resourceIds.update((ids) =>
      checked ? [...new Set([...ids, resourceId])] : ids.filter((id) => id !== resourceId),
    );
  }

  protected submit(): void {
    if (!this.canSubmit()) return;

    this.busy.set(true);
    this.error.set(null);

    const payload = this.payload();
    const editing = this.editing();
    const request = editing ? this.api.update(editing.id, payload) : this.api.create(payload);

    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.dialogOpen.set(false);
        this.catalog.invalidate();
        this.messages.add({ severity: 'success', summary: 'Cambios guardados', life: 2500 });
      },
      error: (error: ApiError) => {
        this.error.set(error);
        this.busy.set(false);
      },
    });
  }

  private payload() {
    return {
      name: this.name().trim(),
      durationMinutes: this.duration() as number,
      price: this.price(),
      // Fuera de las barberías no se toca: se conserva lo que hubiera.
      ...(this.loyaltyEnabled()
        ? { loyaltyVisits: this.loyaltyOn() ? this.loyaltyVisits() : null }
        : {}),
      resourceIds: this.resourceIds(),
    };
  }

  protected archive(service: Service): void {
    this.confirmation.confirm({
      message: `¿Eliminar el servicio "${service.name}"? Las reservas ya hechas se conservan.`,
      header: 'Eliminar',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí',
      rejectLabel: 'No',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.archive(service.id).subscribe(() => this.catalog.invalidate()),
    });
  }

  protected resourceNames(service: Service): string {
    return (this.catalog.resources() ?? [])
      .filter((resource) => service.resourceIds.includes(resource.id))
      .map((resource) => resource.name)
      .join(', ');
  }
}
