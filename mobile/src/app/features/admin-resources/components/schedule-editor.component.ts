import {
  ChangeDetectionStrategy,
  Component,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { IonButton, IonIcon, IonInput, IonSpinner } from '@ionic/angular/standalone';
import type { InputCustomEvent } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  closeOutline,
  copyOutline,
  trashOutline,
} from 'ionicons/icons';

import type { ScheduleEntry } from '../../../api/resources.types';
import { type DayEntry, type ScheduleWording, SCHEDULE_WORDING } from '../schedule-wording';
import { WEEK_ORDER, WEEKDAYS } from '../weekdays';

export type { DayEntry };

/** Un descanso a medio escribir: de qué día, entre qué horas y si no cabe. */
interface BreakDraft {
  weekday: number;
  start: string;
  end: string;
  error: string | null;
}

/** Un día de la semana con sus tramos; sin ninguno, cerrado. */
export interface ScheduleDay {
  weekday: number;
  label: string;
  entries: DayEntry[];
}

/** "Copiar" lleva el día a toda la semana laboral; el domingo va aparte. */
const COPY_TARGETS = [1, 2, 3, 4, 5, 6];

/**
 * La semana del recurso, como en la web: los siete días de lunes a domingo,
 * cada uno con sus tramos —varios son un turno partido— y "Cerrado" si no
 * tiene ninguno. El backend sustituye el horario entero de una vez, así que
 * aquí se edita una copia y sólo al guardar sale la semana completa.
 *
 * Un tramo es cuando atiende; el descanso es el hueco entre dos. Para no
 * tener que partir el día a mano, "Descanso" pide de qué hora a qué hora y
 * parte el tramo solo. Al backend le llegan dos tramos normales, los mismos
 * que escribiría la web.
 *
 * Las palabras y las horas propuestas llegan en `wording`. Las mesas no usan
 * este editor: abren cuando abre el restaurante (Negocio › Horario).
 */
@Component({
  selector: 'app-schedule-editor',
  imports: [IonButton, IonIcon, IonInput, IonSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './schedule-editor.component.html',
  styleUrls: ['./schedule-editor.component.scss'],
})
export class ScheduleEditorComponent {
  readonly entries = input.required<ScheduleEntry[]>();
  readonly isSaving = input(false);
  readonly wording = input<ScheduleWording>(SCHEDULE_WORDING);
  readonly save = output<ScheduleEntry[]>();

  readonly days = signal<ScheduleDay[]>([]);

  /** El descanso que se está escribiendo; uno a la vez. */
  readonly breakDraft = signal<BreakDraft | null>(null);

  constructor() {
    addIcons({ addOutline, closeOutline, copyOutline, trashOutline });

    // Lo guardado manda: al llegar del backend se descarta lo que hubiera en
    // pantalla, que sólo puede ser una edición ya enviada.
    effect(() => this.days.set(groupByDay(this.entries())));
  }

  /**
   * Un tramo más. Si el día ya tiene alguno, el nuevo empieza donde acaba el
   * último, que es como se escribe un turno partido; si no, una jornada.
   */
  addEntry(weekday: number): void {
    this.updateDay(weekday, (entries) => {
      const last = entries.at(-1);

      return [
        ...entries,
        last
          ? { startTime: last.endTime, endTime: last.endTime }
          : { ...this.wording().newEntry },
      ];
    });
  }

  removeEntry(weekday: number, index: number): void {
    this.updateDay(weekday, (entries) =>
      entries.filter((_, position) => position !== index),
    );
  }

  changeStart(weekday: number, index: number, event: InputCustomEvent): void {
    this.patchEntry(weekday, index, { startTime: readTime(event) });
  }

  changeEnd(weekday: number, index: number, event: InputCustomEvent): void {
    this.patchEntry(weekday, index, { endTime: readTime(event) });
  }

  /** Pone el horario de este día en todos los de lunes a sábado. */
  copyToWeek(weekday: number): void {
    const source = this.days().find((day) => day.weekday === weekday);

    if (!source) {
      return;
    }

    this.days.update((days) =>
      days.map((day) =>
        COPY_TARGETS.includes(day.weekday)
          ? { ...day, entries: source.entries.map((entry) => ({ ...entry })) }
          : day,
      ),
    );
  }

  /** El hueco entre el tramo anterior y éste, si lo hay: es un descanso. */
  gapBefore(day: ScheduleDay, index: number): { start: string; end: string } | null {
    const previous = day.entries[index - 1];
    const entry = day.entries[index];

    return previous && entry && previous.endTime < entry.startTime
      ? { start: previous.endTime, end: entry.startTime }
      : null;
  }

  openBreak(weekday: number): void {
    this.breakDraft.set({ weekday, ...this.wording().newGap, error: null });
  }

  closeBreak(): void {
    this.breakDraft.set(null);
  }

  changeBreakStart(event: InputCustomEvent): void {
    this.breakDraft.update(
      (draft) => draft && { ...draft, start: readTime(event), error: null },
    );
  }

  changeBreakEnd(event: InputCustomEvent): void {
    this.breakDraft.update(
      (draft) => draft && { ...draft, end: readTime(event), error: null },
    );
  }

  /** Parte el tramo del día alrededor del descanso, o dice por qué no cabe. */
  applyBreak(): void {
    const draft = this.breakDraft();
    const day = draft && this.days().find((candidate) => candidate.weekday === draft.weekday);

    if (!draft || !day) {
      return;
    }

    const result = withBreak(day.entries, draft.start, draft.end);

    if (typeof result === 'string') {
      this.breakDraft.set({ ...draft, error: result });
      return;
    }

    this.updateDay(draft.weekday, () => result);
    this.breakDraft.set(null);
  }

  submit(): void {
    this.save.emit(
      this.days().flatMap((day) =>
        day.entries.map((entry) => ({ weekday: day.weekday, ...entry })),
      ),
    );
  }

  private patchEntry(
    weekday: number,
    index: number,
    change: Partial<DayEntry>,
  ): void {
    this.updateDay(weekday, (entries) =>
      entries.map((entry, position) =>
        position === index ? { ...entry, ...change } : entry,
      ),
    );
  }

  private updateDay(
    weekday: number,
    change: (entries: DayEntry[]) => DayEntry[],
  ): void {
    this.days.update((days) =>
      days.map((day) =>
        day.weekday === weekday ? { ...day, entries: change(day.entries) } : day,
      ),
    );
  }
}

/**
 * Los tramos de un día con un descanso de `start` a `end`: lo que cae dentro
 * se quita, y un tramo que lo rodea queda partido en dos. Si el descanso no
 * tiene sentido o no toca ningún tramo, devuelve por qué.
 */
export function withBreak(
  entries: readonly DayEntry[],
  start: string,
  end: string,
): DayEntry[] | string {
  if (!start || !end || start >= end) {
    return 'Tiene que terminar después de empezar.';
  }

  const touches = (entry: DayEntry) => entry.startTime < end && start < entry.endTime;

  if (!entries.some(touches)) {
    return 'Eso no cae dentro del horario de este día.';
  }

  return entries
    .flatMap((entry) =>
      touches(entry)
        ? [
            ...(entry.startTime < start
              ? [{ startTime: entry.startTime, endTime: start }]
              : []),
            ...(end < entry.endTime ? [{ startTime: end, endTime: entry.endTime }] : []),
          ]
        : [entry],
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** La lista plana del backend, repartida en los siete días de la semana. */
function groupByDay(entries: readonly ScheduleEntry[]): ScheduleDay[] {
  return WEEK_ORDER.map((weekday) => ({
    weekday,
    label: WEEKDAYS[weekday],
    entries: entries
      .filter((entry) => entry.weekday === weekday)
      .map(({ startTime, endTime }) => ({ startTime, endTime }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
  }));
}

/** El campo de hora entrega "HH:MM"; vacío, se deja el valor a medias. */
function readTime(event: InputCustomEvent): string {
  const value = event.detail.value;

  return typeof value === 'string' ? value : '';
}
