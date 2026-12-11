import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  IonButton,
  IonSegment,
  IonSegmentButton,
  type SegmentCustomEvent,
} from '@ionic/angular/standalone';

import type {
  PublicFloorPlan,
  PublicFloorPlanCanvas,
  PublicFloorTable,
  PublicTableStatus,
} from '../../../api/floor-plans.types';
import {
  FloorPlanCanvasComponent,
  type PlanTable,
  type PlanTableTone,
} from '../../../shared/components/floor-plan-canvas.component';

const TONE: Record<PublicTableStatus, PlanTableTone> = {
  FREE: 'free',
  UNAVAILABLE: 'busy',
  TOO_SMALL: 'small',
};

/**
 * "Elígela por mí": la mesa libre más chica donde caben, para no gastar una
 * grande en una pareja; si empatan, la primera por nombre.
 */
export function pickBestTable(
  tables: readonly PublicFloorTable[],
): PublicFloorTable | null {
  return (
    [...tables]
      .filter((table) => table.status === 'FREE')
      .sort(
        (a, b) =>
          (a.capacity ?? Number.MAX_SAFE_INTEGER) -
            (b.capacity ?? Number.MAX_SAFE_INTEGER) ||
          a.name.localeCompare(b.name, 'es', { numeric: true }),
      )[0] ?? null
  );
}

/**
 * El paso de la mesa en la reserva de un restaurante con plano: el salón a
 * la hora elegida, con las mesas libres resaltadas. Sólo marca: la elección
 * sale por `picked` y el asistente decide.
 */
@Component({
  selector: 'app-table-picker',
  imports: [IonButton, IonSegment, IonSegmentButton, FloorPlanCanvasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './table-picker.component.html',
  styleUrls: ['./table-picker.component.scss'],
})
export class TablePickerComponent {
  readonly plan = input.required<PublicFloorPlan>();
  readonly chosenId = input<string | null>(null);

  readonly picked = output<string>();

  /** La zona que se ve; null = la de la mesa elegida o la primera. */
  private readonly zoneId = signal<string | null>(null);

  readonly zones = computed(() =>
    this.plan().plans.map((canvas) => ({
      id: canvas.id,
      label: canvas.name ?? 'Salón',
      free: canvas.tables.filter((table) => table.status === 'FREE').length,
    })),
  );

  readonly visible = computed<PublicFloorPlanCanvas | null>(() => {
    const plans = this.plan().plans;
    const chosen = this.chosenId();

    return (
      plans.find((canvas) => canvas.id === this.zoneId()) ??
      plans.find((canvas) => canvas.tables.some((t) => t.id === chosen)) ??
      plans[0] ??
      null
    );
  });

  readonly tables = computed<PlanTable[]>(() => {
    const chosen = this.chosenId();
    const party = this.plan().partySize;

    return (this.visible()?.tables ?? []).flatMap((table) => {
      if (!table.placement) return [];

      const state =
        table.id === chosen
          ? 'elegida'
          : table.status === 'FREE'
            ? 'libre'
            : table.status === 'TOO_SMALL'
              ? `muy chica para ${party}`
              : 'ocupada a esa hora';

      return [
        {
          id: table.id,
          name: table.name,
          capacity: table.capacity,
          placement: table.placement,
          tone: table.id === chosen ? 'chosen' : TONE[table.status],
          ariaLabel: `${table.name}, ${table.capacity ?? '—'} personas, ${state}`,
          interactive: table.status === 'FREE',
        },
      ];
    });
  });

  /** Las libres que el dueño no puso en el plano: se ofrecen en lista. */
  readonly freeUnplaced = computed(() =>
    this.plan().unplaced.filter((table) => table.status === 'FREE'),
  );

  private readonly allTables = computed(() => [
    ...this.plan().plans.flatMap((canvas) => canvas.tables),
    ...this.plan().unplaced,
  ]);

  readonly anyFree = computed(() =>
    this.allTables().some((table) => table.status === 'FREE'),
  );

  constructor() {
    // Otra hora trae otro plano: si la zona que se miraba ya no está, se suelta.
    effect(() => {
      const ids = this.plan().plans.map((canvas) => canvas.id);
      untracked(() => {
        if (this.zoneId() && !ids.includes(this.zoneId()!))
          this.zoneId.set(null);
      });
    });
  }

  chooseZone(event: SegmentCustomEvent): void {
    const value = event.detail.value;
    if (typeof value === 'string') this.zoneId.set(value);
  }

  pickForMe(): void {
    const best = pickBestTable(this.allTables());
    if (!best) return;

    const zone = this.plan().plans.find((canvas) =>
      canvas.tables.some((table) => table.id === best.id),
    );
    if (zone) this.zoneId.set(zone.id);
    this.picked.emit(best.id);
  }
}
