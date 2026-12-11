import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core';

import {
  addDays,
  nowIn,
  parseDateString,
  startOfWeek,
  toDateString,
  today,
} from '../../../common/dates';
import { WEEKDAY_SHORT_LABELS } from '../../../common/labels';

interface StripDay {
  key: string;
  weekday: number;
  dayNumber: number;
  isToday: boolean;
  disabled: boolean;
}

/**
 * Carrusel semanal de fechas (domingo a sábado) con flechas. Emite la fecha
 * elegida como "YYYY-MM-DD"; `disabledWeekdays` apaga los días en que el
 * recurso no atiende y, salvo `allowPast`, los días pasados no se eligen.
 */
@Component({
  selector: 'app-week-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center gap-1 sm:gap-2">
      <button
        type="button"
        class="text-ink-300 hover:text-ink-500 flex h-9 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent sm:w-9 disabled:cursor-not-allowed disabled:opacity-40"
        [disabled]="!canGoBack()"
        (click)="shift(-1)"
        aria-label="Semana anterior"
      >
        <i class="pi pi-chevron-left"></i>
      </button>

      <div class="grid flex-1 grid-cols-7 gap-1 sm:gap-1.5">
        @for (day of days(); track day.key) {
          <button
            type="button"
            class="sc-chip flex cursor-pointer flex-col items-center gap-0.5 py-2"
            [class.sc-chip-active]="day.key === selected()"
            [disabled]="day.disabled"
            [attr.aria-pressed]="day.key === selected()"
            (click)="pick(day.key)"
          >
            <span class="text-[0.65rem] font-medium uppercase opacity-80">
              {{ weekdayShortLabels[day.weekday] }}
            </span>
            <span class="text-base leading-none font-semibold">{{ day.dayNumber }}</span>
            @if (day.isToday) {
              <span class="mt-0.5 h-1 w-1 rounded-full bg-current"></span>
            }
          </button>
        }
      </div>

      <button
        type="button"
        class="text-ink-300 hover:text-ink-500 flex h-9 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent sm:w-9"
        (click)="shift(1)"
        aria-label="Semana siguiente"
      >
        <i class="pi pi-chevron-right"></i>
      </button>
    </div>
    <p class="text-ink-300 mt-2 text-center text-xs font-medium first-letter:uppercase">
      {{ monthLabel() }}
    </p>
  `,
})
export class WeekStrip {
  protected readonly weekdayShortLabels = WEEKDAY_SHORT_LABELS;
  /** Fecha elegida, "YYYY-MM-DD". */
  readonly selected = model<string>(toDateString(new Date()));
  /** Días (0-6) sin horario: se apagan. */
  readonly disabledWeekdays = input<readonly number[]>([]);
  /** Permitir días pasados (agenda del negocio sí; reserva del cliente no). */
  readonly allowPast = input(false);
  /** Zona del negocio: decide qué día es "hoy" y desde cuándo se puede reservar. */
  readonly timeZone = input<string | undefined>();

  private readonly weekOffset = signal(0);

  protected readonly weekStart = computed(() =>
    addDays(startOfWeek(parseDateString(this.selected())), this.weekOffset() * 7),
  );

  protected readonly days = computed<StripDay[]>(() => {
    const todayKey = today(this.timeZone());
    const start = this.weekStart();

    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(start, index);
      const key = toDateString(date);

      return {
        key,
        weekday: date.getDay(),
        dayNumber: date.getDate(),
        isToday: key === todayKey,
        disabled:
          (!this.allowPast() && key < todayKey) || this.disabledWeekdays().includes(date.getDay()),
      };
    });
  });

  protected readonly canGoBack = computed(
    () =>
      this.allowPast() ||
      toDateString(this.weekStart()) > toDateString(startOfWeek(nowIn(this.timeZone()))),
  );

  protected readonly monthLabel = computed(() =>
    new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' }).format(
      addDays(this.weekStart(), 3),
    ),
  );

  protected shift(direction: -1 | 1): void {
    this.weekOffset.update((offset) => offset + direction);
  }

  /** Al elegir, la semana visible pasa a ser la del día elegido. */
  protected pick(key: string): void {
    this.selected.set(key);
    this.weekOffset.set(0);
  }
}
