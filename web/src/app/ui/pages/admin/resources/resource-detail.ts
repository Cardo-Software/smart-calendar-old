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
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';

import { type ApiError } from '../../../../common/api-error';
import { errorMessage } from '../../../../common/labels';
import { trackChanges } from '../../../../common/track-changes';
import { resourceLabel } from '../../../../core/domain/business/vertical.presets';
import type {
  ResourceDetail,
  ScheduleEntry,
} from '../../../../core/domain/resources/resources.models';
import { SCHEDULE_WORDING } from '../../../../core/domain/resources/schedule-wording';
import { AuthStore } from '../../../../data/auth/auth.store';
import { CatalogStore } from '../../../../data/bookings/catalog.store';
import { ResourcesService } from '../../../../data/resources/resources.service';
import { EmptyState, Skeleton } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import {
  ImageUpload,
  PortfolioEditor,
  ScheduleEditor,
  type PortfolioDraftItem,
} from '../../../shared/organisms';

/**
 * Ficha del recurso: datos, foto, servicios que ofrece, horario semanal y
 * (en verticales de belleza) portafolio antes/después. Cada bloque se guarda
 * por separado con su propio botón.
 *
 * Una mesa no tiene ficha: se edita en un diálogo sobre la lista de mesas.
 * Si se llega aquí con una (un enlace viejo), se la manda allí.
 */
@Component({
  selector: 'app-resource-detail',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    CheckboxModule,
    InputNumberModule,
    InputTextModule,
    MessageModule,
    EmptyState,
    Skeleton,
    PageHeader,
    ImageUpload,
    PortfolioEditor,
    ScheduleEditor,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resource-detail.html',
})
export class ResourceDetailPage {
  readonly resourceId = input.required<string>();

  private readonly api = inject(ResourcesService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  protected readonly auth = inject(AuthStore);
  protected readonly catalog = inject(CatalogStore);

  protected readonly resource = signal<ResourceDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<ApiError | null>(null);

  // Datos
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly photo = signal<string | null>(null);
  protected readonly capacity = signal<number | null>(null);
  protected readonly infoBusy = signal(false);
  protected readonly infoError = signal<ApiError | null>(null);

  // Servicios
  protected readonly serviceIds = signal<string[]>([]);
  protected readonly servicesBusy = signal(false);

  // Horario
  protected readonly schedule = signal<ScheduleEntry[]>([]);
  protected readonly scheduleBusy = signal(false);
  protected readonly scheduleError = signal<ApiError | null>(null);

  // Portafolio
  protected readonly portfolio = signal<PortfolioDraftItem[]>([]);
  protected readonly portfolioBusy = signal(false);

  protected readonly labelOne = computed(() =>
    resourceLabel(this.auth.business()?.type ?? 'OTHER', false),
  );
  protected readonly isTable = computed(() => this.resource()?.kind !== 'STAFF');
  protected readonly words = SCHEDULE_WORDING;
  protected readonly showsPortfolio = computed(() => !!this.auth.vertical()?.showsPortfolio);
  protected readonly portfolioComplete = computed(() =>
    this.portfolio().every((item) => item.beforePhoto && item.afterPhoto),
  );

  /** Cada bloque sabe si tiene algo sin guardar: sin cambios, su "Guardar" se apaga. */
  protected readonly infoChanges = trackChanges(() => this.infoPayload());
  protected readonly servicesChanges = trackChanges(() => [...this.serviceIds()].sort());
  protected readonly scheduleChanges = trackChanges(() =>
    this.schedule()
      .map((entry) => ({
        weekday: entry.weekday,
        startTime: entry.startTime.slice(0, 5),
        endTime: entry.endTime.slice(0, 5),
      }))
      .sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime)),
  );
  protected readonly portfolioChanges = trackChanges(() => this.portfolioPayload());

  constructor() {
    this.catalog.ensureLoaded();
    effect(() => {
      const id = this.resourceId();
      untracked(() => this.load(id));
    });
  }

  protected load(id = this.resourceId()): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.api.get(id).subscribe({
      next: (resource) => {
        if (resource.kind === 'TABLE') {
          void this.router.navigate(['/admin/recursos'], {
            queryParams: { mesa: resource.id },
            replaceUrl: true,
          });
          return;
        }

        this.resource.set(resource);
        this.name.set(resource.name);
        this.description.set(resource.description ?? '');
        this.photo.set(resource.photo);
        this.capacity.set(resource.capacity);
        this.serviceIds.set(resource.serviceIds);
        this.schedule.set(resource.schedule);
        this.infoChanges.markSaved();
        this.servicesChanges.markSaved();
        this.scheduleChanges.markSaved();
        this.loading.set(false);

        if (this.showsPortfolio()) {
          this.api.portfolio(id).subscribe((items) => {
            this.portfolio.set(items);
            this.portfolioChanges.markSaved();
          });
        }
      },
      error: (error: ApiError) => {
        this.loadError.set(error);
        this.loading.set(false);
      },
    });
  }

  private infoPayload() {
    return {
      name: this.name().trim(),
      description: this.description().trim() || null,
      photo: this.photo(),
      capacity: this.isTable() ? this.capacity() : undefined,
    };
  }

  protected saveInfo(): void {
    this.infoBusy.set(true);
    this.infoError.set(null);
    const payload = this.infoPayload();

    this.api.update(this.resourceId(), payload).subscribe({
      next: () => {
        this.infoChanges.markSaved(payload);
        this.infoBusy.set(false);
        this.catalog.invalidate();
        this.toast();
      },
      error: (error: ApiError) => {
        this.infoError.set(error);
        this.infoBusy.set(false);
      },
    });
  }

  protected toggleService(serviceId: string, checked: boolean): void {
    this.serviceIds.update((ids) =>
      checked ? [...new Set([...ids, serviceId])] : ids.filter((id) => id !== serviceId),
    );
  }

  protected saveServices(): void {
    this.servicesBusy.set(true);
    this.api.replaceServices(this.resourceId(), this.serviceIds()).subscribe({
      next: (ids) => {
        this.serviceIds.set(ids);
        this.servicesChanges.markSaved();
        this.servicesBusy.set(false);
        this.catalog.invalidate();
        this.toast();
      },
      error: () => this.servicesBusy.set(false),
    });
  }

  protected saveSchedule(): void {
    this.scheduleBusy.set(true);
    this.scheduleError.set(null);

    this.api.replaceSchedule(this.resourceId(), this.schedule()).subscribe({
      next: (entries) => {
        this.schedule.set(entries);
        this.scheduleChanges.markSaved();
        this.scheduleBusy.set(false);
        this.toast();
      },
      error: (error: ApiError) => {
        this.scheduleError.set(error);
        this.scheduleBusy.set(false);
      },
    });
  }

  /** Sólo los pares completos: un par a medias no se envía ni cuenta como cambio. */
  private portfolioPayload() {
    return this.portfolio()
      .filter((item) => item.beforePhoto && item.afterPhoto)
      .map((item) => ({
        beforePhoto: item.beforePhoto as string,
        afterPhoto: item.afterPhoto as string,
      }));
  }

  protected savePortfolio(): void {
    this.portfolioBusy.set(true);

    this.api.replacePortfolio(this.resourceId(), this.portfolioPayload()).subscribe({
      next: (saved) => {
        this.portfolio.set(saved);
        this.portfolioChanges.markSaved();
        this.portfolioBusy.set(false);
        this.toast();
      },
      error: () => this.portfolioBusy.set(false),
    });
  }

  protected archive(): void {
    this.confirmation.confirm({
      message:
        'Se ocultará del catálogo y de la página pública. Su historial de reservas se conserva. ¿Continuar?',
      header: 'Dar de baja',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí',
      rejectLabel: 'No',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () =>
        this.api.archive(this.resourceId()).subscribe(() => {
          this.catalog.invalidate();
          void this.router.navigateByUrl('/admin/recursos');
        }),
    });
  }

  protected errorKey(error: ApiError): string {
    return errorMessage(error);
  }

  private toast(summary = 'Cambios guardados'): void {
    this.messages.add({ severity: 'success', summary, life: 2500 });
  }
}
