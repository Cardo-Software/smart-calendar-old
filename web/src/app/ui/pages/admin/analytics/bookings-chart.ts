import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type {
  AnalyticsGranularity,
  SeriesPoint,
} from '../../../../core/domain/analytics/analytics.models';
import { MONTH_SHORT_LABELS } from '../../../../common/labels';

/** Las capas de cada barra, de abajo arriba. */
const LAYERS = [
  { key: 'completed', label: 'Atendidas', swatch: 'bg-emerald-500' },
  { key: 'upcoming', label: 'Por atender', swatch: 'bg-primary-400' },
  { key: 'noShow', label: 'No se presentó', swatch: 'bg-amber-400' },
  { key: 'cancelled', label: 'Canceladas', swatch: 'bg-ink-100' },
] as const;

/** Como mucho una docena de etiquetas en el eje: más no se leen. */
const MAX_AXIS_LABELS = 12;

interface Bar {
  start: string;
  label: string;
  showLabel: boolean;
  total: number;
  summary: string;
  segments: { key: string; swatch: string; percent: number }[];
}

/** Reservas por día, semana o mes, apiladas por cómo terminaron. */
@Component({
  selector: 'app-bookings-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="mb-4 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs">
      @for (layer of layers; track layer.key) {
        <li class="text-ink-400 flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-sm" [class]="layer.swatch" aria-hidden="true"></span>
          {{ layer.label }}
        </li>
      }
    </ul>

    <div class="flex gap-2">
      <div
        class="text-ink-300 flex h-48 w-6 shrink-0 flex-col justify-between text-right text-[0.65rem] tabular-nums"
        aria-hidden="true"
      >
        <span>{{ max() }}</span>
        <span>{{ max() > 1 ? Math.round(max() / 2) : '' }}</span>
        <span>0</span>
      </div>
      <div class="min-w-0 flex-1">
        <ol
          class="border-line m-0 flex h-48 list-none items-end gap-[2px] border-b border-l p-0 pl-[2px]"
          [attr.aria-label]="'Reservas por ' + unitLabel()"
        >
          @for (bar of bars(); track bar.start) {
            <li
              class="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
              [attr.aria-label]="bar.summary"
              [title]="bar.summary"
            >
              <div
                class="flex w-full flex-col-reverse overflow-hidden rounded-t-[3px] transition-all group-hover:opacity-80"
                [style.height.%]="max() === 0 ? 0 : (bar.total / max()) * 100"
              >
                @for (segment of bar.segments; track segment.key) {
                  <span
                    class="block w-full"
                    [class]="segment.swatch"
                    [style.height.%]="segment.percent"
                  ></span>
                }
              </div>
            </li>
          }
        </ol>
        <div class="mt-1.5 flex gap-[2px] pl-[2px]" aria-hidden="true">
          @for (bar of bars(); track bar.start) {
            <span
              class="text-ink-300 min-w-0 flex-1 overflow-visible text-center text-[0.65rem] whitespace-nowrap tabular-nums"
              >{{ bar.showLabel ? bar.label : '' }}</span
            >
          }
        </div>
      </div>
    </div>
  `,
})
export class BookingsChart {
  readonly series = input.required<SeriesPoint[]>();
  readonly granularity = input.required<AnalyticsGranularity>();

  protected readonly layers = LAYERS;
  protected readonly Math = Math;

  protected readonly max = computed(() =>
    Math.max(0, ...this.series().map((point) => this.totalOf(point))),
  );

  protected readonly unitLabel = computed(
    () => ({ DAY: 'día', WEEK: 'semana', MONTH: 'mes' })[this.granularity()],
  );

  protected readonly bars = computed<Bar[]>(() => {
    const points = this.series();
    const step = Math.ceil(points.length / MAX_AXIS_LABELS);

    return points.map((point, index) => {
      const total = this.totalOf(point);
      const label = this.labelOf(point.start);

      return {
        start: point.start,
        label,
        showLabel: index % step === 0,
        total,
        summary:
          `${this.prefix()} ${label}: ${total} reservas` +
          LAYERS.filter((layer) => point[layer.key] > 0)
            .map((layer) => `, ${point[layer.key]} ${layer.label.toLowerCase()}`)
            .join(''),
        segments: LAYERS.map((layer) => ({
          key: layer.key,
          swatch: layer.swatch,
          percent: total === 0 ? 0 : (point[layer.key] / total) * 100,
        })),
      };
    });
  });

  private prefix(): string {
    return { DAY: 'Día', WEEK: 'Semana del', MONTH: 'Mes de' }[this.granularity()];
  }

  private totalOf(point: SeriesPoint): number {
    return point.completed + point.upcoming + point.noShow + point.cancelled;
  }

  private labelOf(start: string): string {
    const day = +start.slice(8);
    const month = MONTH_SHORT_LABELS[+start.slice(5, 7)];

    if (this.granularity() === 'MONTH') return month;
    if (this.granularity() === 'WEEK') return `${day} ${month}`;
    // Por día basta el número; el mes, cuando empieza o en el primer día.
    return day === 1 || start === this.series()[0]?.start ? `${day} ${month}` : `${day}`;
  }
}
