import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

import type { ScheduleEntry } from '../../../core/domain/resources/resources.models';
import { WEEKDAY_LABELS } from '../../../common/labels';

interface DayRow {
  weekday: number;
  entries: { startTime: string; endTime: string }[];
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT_ENTRY = { startTime: '09:00', endTime: '18:00' };

/**
 * Horario semanal por día con varios tramos (turno partido). Emite la lista
 * plana que espera la API; la validación de solapes la hace el backend.
 *
 * Cómo se llama cada franja y con qué horas nace las decide quien lo usa:
 * tramos de una jornada para una persona, turnos de comida y cena para el
 * restaurante.
 */
@Component({
  selector: 'app-schedule-editor',
  imports: [FormsModule, ButtonModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-2">
      @for (row of rows(); track row.weekday) {
        <div
          class="border-line flex flex-col gap-2 rounded-xl border px-3 py-2.5 sm:flex-row sm:items-start"
        >
          <div class="flex w-full items-center justify-between sm:w-32 sm:pt-1.5">
            <span class="text-ink-500 text-sm font-semibold">{{ weekdayLabels[row.weekday] }}</span>
            @if (row.entries.length === 0) {
              <span class="text-ink-300 text-xs sm:hidden">Cerrado</span>
            }
          </div>
          <div class="flex flex-1 flex-col gap-2">
            @for (entry of row.entries; track $index; let index = $index) {
              <div class="flex items-center gap-2">
                <input
                  type="time"
                  class="border-line text-ink-500 min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-sm sm:max-w-36"
                  [attr.aria-label]="
                    'Inicio del ' +
                    entryLabel().toLowerCase() +
                    ' del ' +
                    weekdayLabels[row.weekday]
                  "
                  [ngModel]="entry.startTime"
                  (ngModelChange)="update(row.weekday, index, 'startTime', $event)"
                />
                <span class="text-ink-300 text-xs">–</span>
                <input
                  type="time"
                  class="border-line text-ink-500 min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-sm sm:max-w-36"
                  [attr.aria-label]="
                    'Fin del ' + entryLabel().toLowerCase() + ' del ' + weekdayLabels[row.weekday]
                  "
                  [ngModel]="entry.endTime"
                  (ngModelChange)="update(row.weekday, index, 'endTime', $event)"
                />
                <button
                  type="button"
                  class="text-ink-300 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent hover:text-red-600"
                  (click)="remove(row.weekday, index)"
                  [attr.aria-label]="
                    'Quitar ' + entryLabel().toLowerCase() + ' del ' + weekdayLabels[row.weekday]
                  "
                >
                  <i class="pi pi-trash text-sm"></i>
                </button>
              </div>
            }
            @if (row.entries.length === 0) {
              <span class="text-ink-300 hidden pt-1.5 text-sm sm:inline">Cerrado</span>
            }
          </div>
          <div class="flex gap-1 sm:pt-0.5">
            <p-button
              icon="pi pi-plus"
              [text]="true"
              size="small"
              [label]="entryLabel()"
              (onClick)="add(row.weekday)"
            />
            @if (row.entries.length > 0 && row.weekday !== 0) {
              <p-button
                icon="pi pi-copy"
                [text]="true"
                size="small"
                severity="secondary"
                pTooltip="Copiar a lunes-sábado"
                ariaLabel="Copiar a lunes-sábado"
                (onClick)="copyToAll(row.weekday)"
              />
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class ScheduleEditor {
  protected readonly weekdayLabels = WEEKDAY_LABELS;
  readonly value = input<readonly ScheduleEntry[]>([]);
  readonly entryLabel = input('Tramo');
  readonly newEntry = input(DEFAULT_ENTRY);
  readonly valueChange = output<ScheduleEntry[]>();

  private readonly draft = signal<Map<number, { startTime: string; endTime: string }[]> | null>(
    null,
  );

  protected readonly rows = computed<DayRow[]>(() => {
    const map = this.draft() ?? this.groupInput();

    return WEEKDAYS.map((weekday) => ({ weekday, entries: map.get(weekday) ?? [] }));
  });

  private groupInput(): Map<number, { startTime: string; endTime: string }[]> {
    const map = new Map<number, { startTime: string; endTime: string }[]>();

    for (const entry of this.value()) {
      const bucket = map.get(entry.weekday) ?? [];
      bucket.push({ startTime: entry.startTime, endTime: entry.endTime });
      map.set(entry.weekday, bucket);
    }

    return map;
  }

  private mutate(work: (map: Map<number, { startTime: string; endTime: string }[]>) => void): void {
    const map = new Map(
      [...(this.draft() ?? this.groupInput())].map(([k, v]) => [k, v.map((e) => ({ ...e }))]),
    );
    work(map);
    this.draft.set(map);
    this.valueChange.emit(
      [...map.entries()].flatMap(([weekday, entries]) =>
        entries.map((entry) => ({ weekday, ...entry })),
      ),
    );
  }

  protected add(weekday: number): void {
    this.mutate((map) => {
      const bucket = map.get(weekday) ?? [];
      const last = bucket[bucket.length - 1];
      bucket.push(
        last ? { startTime: last.endTime, endTime: last.endTime } : { ...this.newEntry() },
      );
      map.set(weekday, bucket);
    });
  }

  protected remove(weekday: number, index: number): void {
    this.mutate((map) => {
      const bucket = map.get(weekday) ?? [];
      bucket.splice(index, 1);
      map.set(weekday, bucket);
    });
  }

  protected update(
    weekday: number,
    index: number,
    field: 'startTime' | 'endTime',
    value: string,
  ): void {
    this.mutate((map) => {
      const bucket = map.get(weekday);
      if (bucket?.[index]) {
        bucket[index][field] = value;
      }
    });
  }

  /** Copia el horario de un día a todos los demás de lunes a sábado. */
  protected copyToAll(weekday: number): void {
    this.mutate((map) => {
      const source = (map.get(weekday) ?? []).map((entry) => ({ ...entry }));
      for (const day of [1, 2, 3, 4, 5, 6]) {
        map.set(
          day,
          source.map((entry) => ({ ...entry })),
        );
      }
    });
  }
}
