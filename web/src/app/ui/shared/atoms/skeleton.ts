import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Bloques de carga; `count` filas de la altura indicada. */
@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3', 'aria-busy': 'true' },
  template: `
    @for (row of rows(); track row) {
      <div class="sc-skeleton w-full" [style.height]="height()"></div>
    }
  `,
})
export class Skeleton {
  readonly count = input(3);
  readonly height = input('3.5rem');
  protected readonly rows = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
