import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonTitle,
  IonToast,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  barChartOutline,
  calendarOutline,
  checkmarkCircle,
  chevronForwardOutline,
  copyOutline,
  ellipseOutline,
  eyeOutline,
  globeOutline,
  peopleOutline,
  shareOutline,
} from 'ionicons/icons';

import { apiErrorMessage } from '../../api/api-error.types';
import { DashboardApi } from '../../api/dashboard.api';
import type {
  DashboardSummary,
  ResourceOccupancy,
} from '../../api/dashboard.types';
import { ClientPreviewService } from '../../core/services/client-preview.service';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { SessionService } from '../../core/services/session.service';
import { businessVertical } from '../../shared/utils/business-verticals';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { StatusTagComponent } from '../../shared/components/status-tag.component';
import { formatLongDate } from '../../shared/utils/calendar-day';
import { publicBusinessUrl } from '../../shared/utils/public-url';

/** Un paso de la puesta a punto, con a dónde lleva resolverlo. */
interface SetupStep {
  label: string;
  done: boolean;
  url: string;
}

/**
 * Lo primero que ve quien abre el panel: cómo va el día de hoy, qué viene
 * después y, mientras el negocio esté a medio montar, qué le falta para poder
 * recibir su primera reserva.
 */
@Component({
  selector: 'app-admin-dashboard',
  imports: [
    IonButton,
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonTitle,
    IonToast,
    IonToolbar,
    EmptyStateComponent,
    SkeletonComponent,
    StatusTagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
})
export class DashboardPage {
  private readonly dashboardApi = inject(DashboardApi);
  private readonly session = inject(SessionService);
  private readonly clientPreview = inject(ClientPreviewService);
  private readonly router = inject(Router);

  /** `?bienvenida=1` al terminar el alta: el saludo de la primera vez. */
  readonly bienvenida = input<string | undefined>();

  readonly summary = signal<DashboardSummary | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly businessName = computed(() => this.session.business()?.name ?? '');

  readonly ownerName = computed(() => this.session.user()?.name ?? '');

  /**
   * El enlace del negocio, el que el dueño comparte: por él entran sus
   * clientes a ver el local y reservar. Nace con el alta.
   */
  readonly publicUrl = computed(() => {
    const slug = this.session.business()?.slug;

    return slug ? publicBusinessUrl(slug) : '';
  });

  /** Compartir con el menú del sistema sólo existe en algunos navegadores. */
  readonly canShare = typeof navigator.share === 'function';

  readonly toastMessage = signal<string | null>(null);

  readonly readableDate = computed(() => {
    const date = this.summary()?.date;

    return date ? formatLongDate(date) : '';
  });

  /**
   * Los cuatro pasos para poder recibir reservas, en el orden en que hay que
   * darlos: sin recursos no hay a quién asignar, sin servicios no hay qué
   * pedir, sin horario no hay huecos, y sin enlazarlos nadie ofrece nada.
   */
  readonly setupSteps = computed<SetupStep[]>(() => {
    const setup = this.summary()?.setup;

    if (!setup) {
      return [];
    }

    // Un restaurante no le pone horario a cada mesa: tiene el suyo.
    const vertical = businessVertical(this.session.business()?.type);
    const sharesSchedule = vertical.resourceKind === 'TABLE';

    return [
      {
        label: `Da de alta tus ${vertical.resourceMany.toLowerCase()}`,
        done: setup.hasResources,
        url: '/admin/recursos',
      },
      {
        label: 'Crea tu catálogo de servicios',
        done: setup.hasServices,
        url: '/admin/negocio/servicios',
      },
      {
        label: sharesSchedule ? 'Pon el horario del restaurante' : 'Ponles horario',
        done: setup.hasSchedule,
        url: sharesSchedule ? '/admin/negocio/horario' : '/admin/recursos',
      },
      {
        label: 'Di quién ofrece cada servicio',
        done: setup.hasLinkedServices,
        url: '/admin/recursos',
      },
    ];
  });

  /** Se enseña sólo mientras quede algo por hacer. */
  readonly isSetupPending = computed(() =>
    this.setupSteps().some((step) => !step.done),
  );

  constructor() {
    addIcons({
      alertCircleOutline,
      barChartOutline,
      calendarOutline,
      checkmarkCircle,
      chevronForwardOutline,
      copyOutline,
      ellipseOutline,
      eyeOutline,
      globeOutline,
      peopleOutline,
      shareOutline,
    });

    // Con esta versión de Angular, Ionic no llega a llamar a ionViewWillEnter:
    // la carga sale de aquí y el gancho queda sólo para refrescar al volver.
    this.load();

    // Las cifras del día salen de las citas y lo que falta por montar, de
    // recursos y servicios: si cambia algo de eso —una cita que el cliente
    // confirma desde el correo, un horario nuevo—, el inicio se pone al día.
    inject(LiveUpdatesService)
      .panelChanges('bookings', 'resources', 'services')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load({ silent: true }));
  }

  ionViewWillEnter(): void {
    this.load();
  }

  /** Cuánto de su horario tiene ocupado, de 0 a 100. */
  occupancyPercent(occupancy: ResourceOccupancy): number {
    if (occupancy.scheduledMinutes === 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.round(
        (occupancy.bookedMinutes / occupancy.scheduledMinutes) * 100,
      ),
    );
  }

  async copyPublicUrl(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.publicUrl());
      this.toastMessage.set('Enlace copiado.');
    } catch {
      // Sin permiso de portapapeles —o fuera de HTTPS, donde no existe— el
      // enlace sigue a la vista y se puede seleccionar a mano.
      this.toastMessage.set('No se pudo copiar. Mantén pulsado el enlace.');
    }
  }

  async sharePublicUrl(): Promise<void> {
    try {
      await navigator.share({
        title: this.businessName(),
        text: `Reserva tu cita en ${this.businessName()}`,
        url: this.publicUrl(),
      });
    } catch {
      // Cerrar el menú sin elegir también llega aquí: no hay nada que avisar.
    }
  }

  /** La página tal y como la ve un cliente, sin salir del panel. */
  openClientPreview(): void {
    this.clientPreview.open();
  }

  goTo(url: string): void {
    void this.router.navigateByUrl(url);
  }

  openBooking(bookingId: string): void {
    void this.router.navigate(['/admin/agenda'], {
      queryParams: { bookingId },
    });
  }

  readableDateOf(day: string): string {
    return formatLongDate(day);
  }

  /**
   * `silent` es el refresco que pide un aviso del servidor: sin esqueleto, y
   * si falla se queda lo que ya se veía.
   */
  private load({ silent = false } = {}): void {
    if (!silent) {
      this.isLoading.set(true);
      this.errorMessage.set(null);
    }

    this.dashboardApi.get().subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        if (!silent) {
          this.isLoading.set(false);
          this.errorMessage.set(apiErrorMessage(error));
        }
      },
    });
  }
}
