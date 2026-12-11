import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';

import type { ApiError } from '../../../../common/api-error';
import type { DashboardSummary } from '../../../../core/domain/dashboard/dashboard.models';
import { resourceLabel } from '../../../../core/domain/business/vertical.presets';
import { AuthStore } from '../../../../data/auth/auth.store';
import { DashboardService } from '../../../../data/dashboard/dashboard.service';
import { BusinessChangesService } from '../../../../data/public/business-changes.service';
import { MONTH_SHORT_LABELS } from '../../../../common/labels';
import { AvatarInitials, EmptyState, StatusBadge } from '../../../shared/atoms';
import { PageHeader, StatCard } from '../../../shared/molecules';

type SetupKey = 'hasResources' | 'hasServices' | 'hasLinkedServices' | 'hasSchedule';

interface ChecklistItem {
  key: SetupKey;
  link: string;
}

/** Un paso de la lista, ya con su texto y si está hecho. */
interface ChecklistStep extends ChecklistItem {
  label: string;
  hint: string;
  done: boolean;
}

/**
 * Inicio del panel: KPIs del día, próximas reservas, ocupación por recurso y
 * la lista de pendientes de configuración mientras el negocio no pueda
 * recibir reservas.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    ButtonModule,
    AvatarInitials,
    EmptyState,
    StatusBadge,
    PageHeader,
    StatCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
})
export class DashboardPage {
  protected readonly monthShortLabels = MONTH_SHORT_LABELS;
  /** `?bienvenida=1` tras el onboarding: saludo de primera vez. */
  readonly bienvenida = input<string | undefined>();

  private readonly api = inject(DashboardService);
  private readonly messages = inject(MessageService);
  protected readonly auth = inject(AuthStore);

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly checklist: ChecklistItem[] = [
    { key: 'hasResources', link: '/admin/recursos' },
    { key: 'hasServices', link: '/admin/servicios' },
    { key: 'hasLinkedServices', link: '/admin/recursos' },
    { key: 'hasSchedule', link: '/admin/recursos' },
  ];

  protected readonly setupComplete = computed(() => {
    const setup = this.summary()?.setup;
    return !!setup && Object.values(setup).every(Boolean);
  });

  /** Los pasos en orden, con el nombre que el giro da a quien atiende. */
  protected readonly setupSteps = computed<ChecklistStep[]>(() => {
    const setup = this.summary()?.setup;
    const resources = this.resourcesLabel().toLowerCase();
    // Un restaurante no le pone horario a cada mesa: tiene el suyo.
    const isRestaurant = this.auth.vertical()?.resourceKind === 'TABLE';
    const texts: Record<SetupKey, { label: string; hint: string }> = {
      hasResources: {
        label: `Da de alta a tus ${resources}`,
        hint: 'Aparecen en tu página para que tus clientes elijan.',
      },
      hasServices: {
        label: 'Crea tus servicios',
        hint: 'Lo que ofreces, con su duración y su precio.',
      },
      hasLinkedServices: {
        label: `Asigna servicios a tus ${resources}`,
        hint: 'Así sólo se reserva lo que cada uno puede atender.',
      },
      hasSchedule: {
        label: isRestaurant ? 'Define el horario del restaurante' : 'Define el horario semanal',
        hint: 'Los días y las horas en que se puede reservar.',
      },
    };

    return this.checklist.map((item) => ({
      ...item,
      // El del restaurante se pone en Mi negocio, no mesa por mesa.
      link: item.key === 'hasSchedule' && isRestaurant ? '/admin/negocio' : item.link,
      ...texts[item.key],
      done: !!setup?.[item.key],
    }));
  });

  protected readonly setupDoneCount = computed(
    () => this.setupSteps().filter((step) => step.done).length,
  );

  /** El primero sin hacer: es el que se resalta para seguir. */
  protected readonly nextSetupKey = computed(
    () => this.setupSteps().find((step) => !step.done)?.key ?? null,
  );

  protected readonly resourcesLabel = computed(() => {
    const business = this.auth.business();
    return business ? resourceLabel(business.type, true) : 'Recursos';
  });

  protected readonly publicUrl = computed(() => {
    const slug = this.auth.business()?.slug;
    return slug ? `${window.location.origin}/n/${slug}` : '';
  });

  constructor() {
    this.load();

    // Una reserva nueva, un alta o un cambio de servicio mueven los números:
    // se ponen al día sin recargar.
    inject(BusinessChangesService)
      .changes(this.auth.business()?.slug ?? '', 'bookings', 'resources', 'services')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(true));
  }

  /** `silent`: el refresco de un aviso en vivo, sin esqueleto ni error a la vista. */
  protected load(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }

    this.api.summary(undefined, silent).subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        if (!silent) {
          this.error.set(error);
          this.loading.set(false);
        }
      },
    });
  }

  protected occupancyPercent(booked: number, scheduled: number): number {
    return scheduled === 0 ? 0 : Math.min(100, Math.round((booked / scheduled) * 100));
  }

  protected async copyPublicUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.publicUrl());
      this.messages.add({ severity: 'success', summary: 'Copiado al portapapeles', life: 2500 });
    } catch {
      // El portapapeles puede estar bloqueado: el enlace sigue visible en pantalla.
    }
  }
}
