import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  NavController,
  type SegmentCustomEvent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowDownOutline,
  arrowUpOutline,
  barChartOutline,
  chevronBackOutline,
  informationCircleOutline,
  removeOutline,
} from 'ionicons/icons';

import { AnalyticsApi } from '../../api/analytics.api';
import type { Analytics } from '../../api/analytics.types';
import { apiErrorMessage } from '../../api/api-error.types';
import { LiveUpdatesService } from '../../core/services/live-updates.service';
import { SessionService } from '../../core/services/session.service';
import { EmptyStateComponent } from '../../shared/components/empty-state.component';
import { SkeletonComponent } from '../../shared/components/skeleton.component';
import { businessVertical } from '../../shared/utils/business-verticals';
import { formatShortDate, today } from '../../shared/utils/calendar-day';
import { formatPrice } from '../../shared/utils/money';
import {
  bookingKpis,
  changeText,
  changeTone,
  occupancyOf,
  presetRange,
  revenueKpis,
  type AnalyticsPreset,
  type Kpi,
} from './analytics-kpis';
import { BookingsChartComponent } from './components/bookings-chart.component';
import { BusyHoursHeatmapComponent } from './components/busy-hours-heatmap.component';

/**
 * Cómo le fue al negocio en un período frente al anterior: reservas,
 * dinero, cuándo se llena, quién atiende más y qué se pide.
 */
@Component({
  selector: 'app-admin-analytics',
  imports: [
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
    EmptyStateComponent,
    SkeletonComponent,
    BookingsChartComponent,
    BusyHoursHeatmapComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics.page.html',
  styleUrls: ['./analytics.page.scss'],
})
export class AnalyticsPage {
  private readonly analyticsApi = inject(AnalyticsApi);
  private readonly session = inject(SessionService);
  private readonly nav = inject(NavController);

  readonly presets: { value: AnalyticsPreset; label: string }[] = [
    { value: '7d', label: '7 días' },
    { value: '30d', label: '30 días' },
    { value: '90d', label: '90 días' },
    { value: '12m', label: '12 meses' },
  ];

  readonly preset = signal<AnalyticsPreset>('30d');
  readonly analytics = signal<Analytics | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);

  readonly resourcesLabel = computed(() =>
    businessVertical(this.session.business()?.type).resourceMany.toLowerCase(),
  );

  readonly rangeLabel = computed(() => {
    const data = this.analytics();

    return data
      ? `${formatShortDate(data.current.from)} – ${formatShortDate(data.current.to)}`
      : '';
  });

  readonly bookingKpis = computed(() => {
    const data = this.analytics();

    return data ? bookingKpis(data) : [];
  });

  readonly revenueKpis = computed(() => {
    const data = this.analytics();

    return data ? revenueKpis(data) : [];
  });

  readonly withRevenue = computed(() => this.revenueKpis().length > 0);

  readonly hasBookings = computed(
    () => (this.analytics()?.current.bookings.total ?? 0) > 0,
  );

  /** La barra de cada servicio, contra el más pedido. */
  readonly topServiceBookings = computed(() =>
    Math.max(
      1,
      ...(this.analytics()?.services.map((row) => row.bookings) ?? []),
    ),
  );

  constructor() {
    addIcons({
      arrowDownOutline,
      arrowUpOutline,
      barChartOutline,
      chevronBackOutline,
      informationCircleOutline,
      removeOutline,
    });

    this.load();

    // Una cita que entra o cambia de estado mueve las cifras.
    inject(LiveUpdatesService)
      .panelChanges('bookings', 'resources', 'services')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load({ silent: true }));
  }

  goBack(): void {
    void this.nav.navigateBack('/admin/inicio');
  }

  choosePreset(event: SegmentCustomEvent): void {
    const value = event.detail.value as AnalyticsPreset | undefined;

    if (!value || value === this.preset()) {
      return;
    }

    this.preset.set(value);
    this.load();
  }

  /** `silent`: el refresco de un aviso en vivo, sin esqueleto ni error. */
  load({ silent = false }: { silent?: boolean } = {}): void {
    if (!silent) {
      this.isLoading.set(true);
      this.errorMessage.set(null);
    }

    const { from, to } = presetRange(this.preset(), today());

    this.analyticsApi.get(from, to).subscribe({
      next: (analytics) => {
        this.analytics.set(analytics);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        if (!silent) {
          this.errorMessage.set(apiErrorMessage(error));
          this.isLoading.set(false);
        }
      },
    });
  }

  changeText(item: Kpi): string {
    return changeText(item);
  }

  changeTone(item: Kpi): string {
    return changeTone(item);
  }

  changeIcon(item: Kpi): string {
    const change = item.change ?? 0;

    if (change === 0) {
      return 'remove-outline';
    }

    return change > 0 ? 'arrow-up-outline' : 'arrow-down-outline';
  }

  occupancy(booked: number, scheduled: number): number {
    return occupancyOf(booked, scheduled);
  }

  price(value: number | null): string {
    return formatPrice(value ?? 0);
  }
}
