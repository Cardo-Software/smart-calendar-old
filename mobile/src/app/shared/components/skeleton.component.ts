import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * El hueco que ocupará el dato mientras llega.
 *
 * Es un hundido —lo mismo que un campo vacío— y no un rectángulo gris, para
 * que la espera se lea como parte del material y no como un parche encima.
 */
@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skeleton.component.html',
  styleUrls: ['./skeleton.component.scss'],
})
export class SkeletonComponent {
  /** Cuántas piezas se pintan, una por línea o por fila. */
  readonly count = input(3);
  /**
   * `line` para texto; `row` para fichas de una lista; `tile` para las cifras
   * de un resumen, de dos en dos; `slot` para una rejilla de horas.
   */
  readonly variant = input<'line' | 'row' | 'tile' | 'slot'>('line');

  readonly items = computed(() =>
    Array.from({ length: this.count() }, (_, index) => index),
  );
}
