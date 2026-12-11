import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

import type {
  AnalyticsGranularity,
  SeriesPoint,
} from '../../../api/analytics.types';
import {
  formatShortDate,
  formatShortMonth,
} from '../../../shared/utils/calendar-day';

type LayerKey = 'completed' | 'upcoming' | 'noShow' | 'cancelled';

/** Las capas de cada barra, de abajo arriba, con su modificador BEM. */
const LAYERS: readonly { key: LayerKey; label: string; modifier: string }[] = [
  { key: 'completed', label: 'Atendidas', modifier: 'completed' },
  { key: 'upcoming', label: 'Por atender', modifier: 'upcoming' },
  { key: 'noShow', label: 'No se presentó', modifier: 'no-show' },
  { key: 'cancelled', label: 'Canceladas', modifier: 'cancelled' },
];

/** En un teléfono no se leen más de seis etiquetas en el eje. */
const MAX_AXIS_LABELS = 6;

export interface ChartBar {
  start: string;
  label: string;
  showLabel: boolean;
  /** Alto de la barra frente a la más alta, 0–100. */
  height: number;
  summary: string;
  segments: { key: LayerKey; modifier: string; percent: number }[];
}

/** Reservas por día, semana o mes, apiladas por cómo terminaron. */
@Component({
  selector: 'app-bookings-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bookings-chart.component.html',
  styleUrls: ['./bookings-chart.component.scss'],
})
export class BookingsChartComponent {
  readonly series = input.required<SeriesPoint[]>();
  readonly granularity = input.required<AnalyticsGranularity>();

  readonly layers = LAYERS;

  readonly max = computed(() =>
    Math.max(0, ...this.series().map((point) => totalOf(point))),
  );

  readonly bars = computed<ChartBar[]>(() => {
    const points = this.series();
    const step = Math.ceil(points.length / MAX_AXIS_LABELS);
    const max = this.max();

    return points.map((point, index) => {
      const total = totalOf(point);
      const label = this.labelOf(point.start);

      return {
        start: point.start,
        label,
        showLabel: index % step === 0,
        height: max === 0 ? 0 : (total / max) * 100,
        summary:
          `${label}: ${total} reservas` +
          LAYERS.filter((layer) => point[layer.key] > 0)
            .map(
              (layer) => `, ${point[layer.key]} ${layer.label.toLowerCase()}`,
            )
            .join(''),
        segments: LAYERS.map((layer) => ({
          key: layer.key,
          modifier: layer.modifier,
          percent: total === 0 ? 0 : (point[layer.key] / total) * 100,
        })),
      };
    });
  });

  private labelOf(start: string): string {
    return this.granularity() === 'MONTH'
      ? formatShortMonth(start)
      : formatShortDate(start);
  }
}

function totalOf(point: SeriesPoint): number {
  return point.completed + point.upcoming + point.noShow + point.cancelled;
}
