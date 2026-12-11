import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Una cifra del período con cómo se movió frente al anterior. `goodWhen`
 * dice hacia dónde es buena noticia: más no-shows es peor, no mejor.
 */
@Component({
  selector: 'app-kpi-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sc-card flex h-full flex-col gap-2 p-4">
      <p class="text-ink-300 truncate text-xs font-semibold">{{ label() }}</p>
      <p class="text-ink-500 text-2xl leading-none font-bold tracking-tight tabular-nums">
        {{ value() }}
      </p>
      <div class="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        @if (change() !== null) {
          <span
            class="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular-nums"
            [class]="toneClass()"
          >
            <i [class]="arrow()" class="text-[0.6rem]" aria-hidden="true"></i>
            {{ changeText() }}
            <span class="sr-only">frente al período anterior</span>
          </span>
        }
        @if (hint()) {
          <span class="text-ink-300">{{ hint() }}</span>
        }
      </div>
    </div>
  `,
})
export class KpiTile {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input<string | null>(null);
  /** Variación frente al período anterior; null si no hay con qué comparar. */
  readonly change = input<number | null>(null);
  /** `pts`: puntos porcentuales, para tasas; si no, porcentaje de variación. */
  readonly unit = input<'%' | 'pts'>('%');
  readonly goodWhen = input<'up' | 'down'>('up');

  protected readonly changeText = computed(() => {
    const change = this.change() ?? 0;
    const sign = change > 0 ? '+' : '';

    return this.unit() === 'pts' ? `${sign}${change} pts` : `${sign}${change}%`;
  });

  protected readonly arrow = computed(() => {
    const change = this.change() ?? 0;

    if (change === 0) return 'pi pi-minus';
    return change > 0 ? 'pi pi-arrow-up' : 'pi pi-arrow-down';
  });

  protected readonly toneClass = computed(() => {
    const change = this.change() ?? 0;

    if (change === 0) return 'bg-ink-50 text-ink-400';

    const good = this.goodWhen() === 'up' ? change > 0 : change < 0;
    return good ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700';
  });
}
