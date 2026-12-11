import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { WEEKDAY_LABELS, WEEKDAY_SHORT_LABELS } from '../../../../common/labels';

/** De lunes a domingo, que es como se lee una semana de trabajo. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Sin reservas, el tramo que se enseña vacío. */
const DEFAULT_HOURS = { first: 9, last: 21 };

interface Cell {
  hour: number;
  count: number;
  /** 0–1: qué tan cerca está de la hora más llena. */
  intensity: number;
  label: string;
}

/** Día de la semana por hora: dónde se concentran las reservas. */
@Component({
  selector: 'app-busy-hours-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overflow-x-auto">
      <table class="w-full border-separate border-spacing-[3px] text-[0.65rem]">
        <caption class="sr-only">
          Reservas por día de la semana y hora de inicio
        </caption>
        <thead>
          <tr>
            <th scope="col" class="w-8"><span class="sr-only">Día</span></th>
            @for (hour of hours(); track hour) {
              <th scope="col" class="text-ink-300 min-w-6 font-semibold tabular-nums">
                {{ hour }}
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.weekday) {
            <tr>
              <th scope="row" class="text-ink-400 pr-1 text-left font-semibold">
                <abbr [title]="row.name" class="no-underline">{{ row.short }}</abbr>
              </th>
              @for (cell of row.cells; track cell.hour) {
                <td
                  class="h-7 rounded-[4px] text-center font-semibold tabular-nums"
                  [class]="cell.intensity > 0.55 ? 'text-white' : 'text-ink-400'"
                  [style.background-color]="colorOf(cell.intensity)"
                  [title]="cell.label"
                >
                  <span class="sr-only">{{ cell.label }}</span>
                  <span aria-hidden="true">{{ cell.count || '' }}</span>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class BusyHoursHeatmap {
  /** [día de la semana, 0 = domingo][hora]. */
  readonly heatmap = input.required<number[][]>();

  private readonly max = computed(() => Math.max(0, ...this.heatmap().flat()));

  /** Sólo las horas con algo, de la primera a la última: el resto es ruido. */
  protected readonly hours = computed(() => {
    const busy = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) =>
      this.heatmap().some((day) => day[hour] > 0),
    );
    const first = busy.length > 0 ? busy[0] : DEFAULT_HOURS.first;
    const last = busy.length > 0 ? busy[busy.length - 1] : DEFAULT_HOURS.last;

    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
  });

  protected readonly rows = computed(() =>
    WEEK_ORDER.map((weekday) => ({
      weekday,
      name: WEEKDAY_LABELS[weekday],
      short: WEEKDAY_SHORT_LABELS[weekday],
      cells: this.hours().map<Cell>((hour) => {
        const count = this.heatmap()[weekday]?.[hour] ?? 0;

        return {
          hour,
          count,
          intensity: this.max() === 0 ? 0 : count / this.max(),
          label: `${WEEKDAY_LABELS[weekday]} a las ${hour}:00: ${count} reservas`,
        };
      }),
    })),
  );

  protected colorOf(intensity: number): string {
    return intensity === 0
      ? 'var(--color-ink-50)'
      : `color-mix(in srgb, var(--p-primary-500) ${Math.round(15 + intensity * 85)}%, white)`;
  }
}
