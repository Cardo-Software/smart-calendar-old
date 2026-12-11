import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

/** De lunes a domingo, como se lee una semana de trabajo. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const WEEKDAY_NAMES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

/** Sin reservas, el tramo que se enseña vacío. */
const DEFAULT_HOURS = { first: 9, last: 21 };

/** Cuántos tonos tiene la escala, además del vacío. */
const LEVELS = 4;

export interface HeatmapCell {
  hour: number;
  count: number;
  /** 0 vacío … 4 la hora más llena. */
  level: number;
  label: string;
}

export interface HeatmapRow {
  weekday: number;
  short: string;
  cells: HeatmapCell[];
}

/** Día de la semana por hora: dónde se concentran las reservas. */
@Component({
  selector: 'app-busy-hours-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './busy-hours-heatmap.component.html',
  styleUrls: ['./busy-hours-heatmap.component.scss'],
})
export class BusyHoursHeatmapComponent {
  /** [día de la semana, 0 = domingo][hora]. */
  readonly heatmap = input.required<number[][]>();

  private readonly max = computed(() => Math.max(0, ...this.heatmap().flat()));

  /** Sólo de la primera hora con algo a la última: el resto es ruido. */
  readonly hours = computed(() => {
    const busy = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) =>
      this.heatmap().some((day) => (day[hour] ?? 0) > 0),
    );
    const first = busy.length > 0 ? busy[0] : DEFAULT_HOURS.first;
    const last = busy.length > 0 ? busy[busy.length - 1] : DEFAULT_HOURS.last;

    return Array.from(
      { length: last - first + 1 },
      (_, index) => first + index,
    );
  });

  readonly rows = computed<HeatmapRow[]>(() =>
    WEEK_ORDER.map((weekday) => ({
      weekday,
      short: WEEKDAY_NAMES[weekday].slice(0, 2),
      cells: this.hours().map((hour) => {
        const count = this.heatmap()[weekday]?.[hour] ?? 0;

        return {
          hour,
          count,
          level:
            count === 0
              ? 0
              : Math.max(1, Math.ceil((count / this.max()) * LEVELS)),
          label: `${WEEKDAY_NAMES[weekday]} a las ${hour}:00: ${count} reservas`,
        };
      }),
    })),
  );
}
