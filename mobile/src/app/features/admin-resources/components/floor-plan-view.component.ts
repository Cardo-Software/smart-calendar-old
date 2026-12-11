import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import {
  IonSegment,
  IonSegmentButton,
  type SegmentCustomEvent,
} from '@ionic/angular/standalone';

import type { FloorPlan } from '../../../api/floor-plans.types';
import {
  FloorPlanCanvasComponent,
  type PlanTable,
} from '../../../shared/components/floor-plan-canvas.component';

/**
 * El plano del restaurante en el panel: sólo para mirar cómo quedó el salón.
 * Se arma y se guarda en la web; aquí, tocar una mesa la abre para editar
 * sus datos, como en la lista.
 */
@Component({
  selector: 'app-floor-plan-view',
  imports: [IonSegment, IonSegmentButton, FloorPlanCanvasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floor-plan-view.component.html',
  styleUrls: ['./floor-plan-view.component.scss'],
})
export class FloorPlanViewComponent {
  readonly plans = input.required<readonly FloorPlan[]>();

  readonly tablePick = output<string>();

  /** La zona que se ve; null = la primera. */
  private readonly chosenId = signal<string | null>(null);

  /** Sólo los planos con algo dibujado: uno vacío no tiene qué enseñar. */
  readonly drawn = computed(() =>
    this.plans().filter(
      (plan) =>
        plan.elements.length > 0 ||
        plan.tables.some((table) => table.placement),
    ),
  );

  readonly tabs = computed(() =>
    this.drawn().map((plan) => ({
      id: plan.id,
      label:
        plan.name ??
        (this.drawn().length === 1 ? 'Tu salón' : 'Salón principal'),
    })),
  );

  readonly visible = computed(() => {
    const drawn = this.drawn();
    return (
      drawn.find((plan) => plan.id === this.chosenId()) ?? drawn[0] ?? null
    );
  });

  readonly tables = computed<PlanTable[]>(() =>
    (this.visible()?.tables ?? []).flatMap((table) =>
      table.placement
        ? [
            {
              id: table.id,
              name: table.name,
              capacity: table.capacity,
              placement: table.placement,
              tone: 'idle' as const,
              ariaLabel: `${table.name}, ${table.capacity ?? 'sin'} personas. Abrir sus datos`,
              interactive: true,
            },
          ]
        : [],
    ),
  );

  /** Mesas que todavía no están en ningún plano. */
  readonly unplaced = computed(
    () =>
      this.plans()
        .flatMap((plan) => plan.tables)
        .filter((table) => !table.placement).length,
  );

  choose(event: SegmentCustomEvent): void {
    const value = event.detail.value;
    if (typeof value === 'string') this.chosenId.set(value);
  }
}
