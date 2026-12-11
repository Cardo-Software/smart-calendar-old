import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectButtonModule } from 'primeng/selectbutton';

import type { ApiError } from '../../../../common/api-error';
import { MONTH_SHORT_LABELS } from '../../../../common/labels';
import { parseDateString, toDateString, today } from '../../../../common/dates';
import type { Analytics } from '../../../../core/domain/analytics/analytics.models';
import {
  MAX_RANGE_DAYS,
  changeOf,
  daysBetween,
  occupancyOf,
  percentOf,
  presetRange,
  type AnalyticsPreset,
} from '../../../../core/domain/analytics/analytics.math';
import { resourceLabel } from '../../../../core/domain/business/vertical.presets';
import { AnalyticsService } from '../../../../data/analytics/analytics.service';
import { AuthStore } from '../../../../data/auth/auth.store';
import { BusinessChangesService } from '../../../../data/public/business-changes.service';
import { EmptyState } from '../../../shared/atoms';
import { PageHeader } from '../../../shared/molecules';
import { BookingsChart } from './bookings-chart';
import { BusyHoursHeatmap } from './busy-hours-heatmap';
import { KpiTile } from './kpi-tile';

type PeriodChoice = AnalyticsPreset | 'custom';

/** Una cifra ya lista para su tarjeta. */
interface Kpi {
  label: string;
  value: string | number;
  hint?: string | null;
  change: number | null;
  unit?: '%' | 'pts';
  goodWhen?: 'up' | 'down';
}

const money = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 0,
});

/**
 * Analítica del negocio: cómo le fue en un período frente al anterior, cuándo
 * se llena, quién y qué se reserva más y, fuera de los restaurantes, cuánto
 * dinero movió.
 */
@Component({
  selector: 'app-analytics',
  imports: [
    FormsModule,
    ButtonModule,
    DatePickerModule,
    SelectButtonModule,
    EmptyState,
    PageHeader,
    BookingsChart,
    BusyHoursHeatmap,
    KpiTile,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics.html',
})
export class AnalyticsPage {
  private readonly api = inject(AnalyticsService);
  protected readonly auth = inject(AuthStore);

  protected readonly periodOptions: { label: string; value: PeriodChoice }[] = [
    { label: '7 días', value: '7d' },
    { label: '30 días', value: '30d' },
    { label: '90 días', value: '90d' },
    { label: '12 meses', value: '12m' },
    { label: 'Otro', value: 'custom' },
  ];

  protected readonly period = signal<PeriodChoice>('30d');
  /** El rango del calendario mientras se elige: [desde, hasta]. */
  protected readonly customDates = signal<Date[] | null>(null);
  protected readonly rangeError = signal<string | null>(null);

  protected readonly analytics = signal<Analytics | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  private range = presetRange('30d', this.today());

  protected readonly resourcesLabel = computed(() => {
    const business = this.auth.business();
    return business ? resourceLabel(business.type, true) : 'Recursos';
  });

  protected readonly rangeLabel = computed(() => {
    const data = this.analytics();
    return data ? `${this.dayLabel(data.current.from)} – ${this.dayLabel(data.current.to)}` : '';
  });

  protected readonly previousLabel = computed(() => {
    const data = this.analytics();
    return data ? `${this.dayLabel(data.previous.from)} – ${this.dayLabel(data.previous.to)}` : '';
  });

  protected readonly bookingKpis = computed<Kpi[]>(() => {
    const data = this.analytics();

    if (!data) return [];

    const now = data.current.bookings;
    const before = data.previous.bookings;
    const rate = (part: number, whole: number) => percentOf(part, whole) ?? 0;
    const pointsChange = (part: (b: typeof now) => number) =>
      now.total === 0 || before.total === 0
        ? null
        : rate(part(now), now.total) - rate(part(before), before.total);
    const occupancy = (period: typeof data.current) =>
      occupancyOf(period.occupancy.bookedMinutes, period.occupancy.scheduledMinutes);

    return [
      { label: 'Reservas', value: now.total, change: changeOf(now.total, before.total) },
      {
        label: 'Atendidas',
        value: now.completed,
        hint: now.total ? `${rate(now.completed, now.total)}% del total` : null,
        change: changeOf(now.completed, before.completed),
      },
      {
        label: 'No asistieron',
        value: `${rate(now.noShow, now.total)}%`,
        hint: `${now.noShow} reservas`,
        change: pointsChange((b) => b.noShow),
        unit: 'pts',
        goodWhen: 'down',
      },
      {
        label: 'Canceladas',
        value: `${rate(now.cancelled, now.total)}%`,
        hint: `${now.cancelled} reservas`,
        change: pointsChange((b) => b.cancelled),
        unit: 'pts',
        goodWhen: 'down',
      },
      {
        label: 'Ocupación',
        value: `${occupancy(data.current)}%`,
        hint: data.current.occupancy.scheduledMinutes === 0 ? 'Sin horario en el período' : null,
        change:
          data.previous.occupancy.scheduledMinutes === 0
            ? null
            : occupancy(data.current) - occupancy(data.previous),
        unit: 'pts',
      },
    ];
  });

  protected readonly revenueKpis = computed<Kpi[]>(() => {
    const data = this.analytics();
    const now = data?.current.revenue;
    const before = data?.previous.revenue;

    if (!now || !before) return [];

    return [
      {
        label: 'Ingresos',
        value: money.format(now.earned),
        hint: 'De reservas atendidas',
        change: changeOf(now.earned, before.earned),
      },
      {
        label: 'Ticket medio',
        value: now.averageTicket === null ? '—' : money.format(now.averageTicket),
        change:
          now.averageTicket === null || before.averageTicket === null
            ? null
            : changeOf(now.averageTicket, before.averageTicket),
      },
      {
        label: 'Por cobrar',
        value: money.format(now.expected),
        hint: 'Pendientes y confirmadas',
        change: null,
      },
      {
        label: 'Se dejó de ganar',
        value: money.format(now.lostToNoShows + now.lostToCancellations),
        hint: `${money.format(now.lostToNoShows)} por no-shows`,
        change: changeOf(
          now.lostToNoShows + now.lostToCancellations,
          before.lostToNoShows + before.lostToCancellations,
        ),
        goodWhen: 'down',
      },
    ];
  });

  protected readonly withRevenue = computed(() => !!this.analytics()?.current.revenue);

  protected readonly hasBookings = computed(
    () => (this.analytics()?.current.bookings.total ?? 0) > 0,
  );

  /** La barra de cada servicio, contra el más pedido. */
  protected readonly topServiceBookings = computed(() =>
    Math.max(1, ...(this.analytics()?.services.map((row) => row.bookings) ?? [])),
  );

  constructor() {
    this.load();

    // Una reserva que entra o cambia de estado mueve las cifras.
    inject(BusinessChangesService)
      .changes(this.auth.business()?.slug ?? '', 'bookings', 'resources', 'services')
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load(true));
  }

  protected choosePeriod(choice: PeriodChoice): void {
    this.period.set(choice);
    this.rangeError.set(null);

    if (choice === 'custom') {
      this.customDates.set([parseDateString(this.range.from), parseDateString(this.range.to)]);
      return;
    }

    this.range = presetRange(choice, this.today());
    this.load();
  }

  /** El calendario avisa con cada clic; sólo se pide al tener los dos extremos. */
  protected chooseDates(dates: Date[] | null): void {
    this.customDates.set(dates);

    const [from, to] = dates ?? [];

    if (!from || !to) return;

    const range = { from: toDateString(from), to: toDateString(to) };

    if (daysBetween(range.from, range.to) > MAX_RANGE_DAYS) {
      this.rangeError.set('Elige como máximo un año.');
      return;
    }

    this.rangeError.set(null);
    this.range = range;
    this.load();
  }

  /** `silent`: el refresco de un aviso en vivo, sin esqueleto ni error a la vista. */
  protected load(silent = false): void {
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
    }

    this.api.get(this.range.from, this.range.to, silent).subscribe({
      next: (analytics) => {
        this.analytics.set(analytics);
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

  protected occupancy(booked: number, scheduled: number): number {
    return occupancyOf(booked, scheduled);
  }

  protected formatMoney(value: number): string {
    return money.format(value);
  }

  private today(): string {
    return today(this.auth.business()?.timezone);
  }

  private dayLabel(day: string): string {
    return `${+day.slice(8)} ${MONTH_SHORT_LABELS[+day.slice(5, 7)]} ${day.slice(0, 4)}`;
  }
}
