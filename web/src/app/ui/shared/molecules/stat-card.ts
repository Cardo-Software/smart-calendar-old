import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Métrica del dashboard: valor grande, etiqueta y un icono tintado. */
@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sc-card flex flex-col gap-3 p-4">
      <div class="flex items-center justify-between gap-2">
        <p class="text-ink-300 truncate text-xs font-semibold">{{ label() }}</p>
        <span
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm"
          [class]="toneClass()"
        >
          <i [class]="icon()" aria-hidden="true"></i>
        </span>
      </div>
      <p class="text-ink-500 text-3xl leading-none font-bold tracking-tight tabular-nums">
        {{ value() }}
      </p>
    </div>
  `,
})
export class StatCard {
  readonly icon = input('pi pi-chart-bar');
  readonly value = input.required<string | number>();
  readonly label = input.required<string>();
  readonly tone = input<'primary' | 'success' | 'warn' | 'ink'>('primary');

  protected toneClass(): string {
    return {
      primary: 'bg-primary-50 text-primary-600',
      success: 'bg-emerald-50 text-emerald-700',
      warn: 'bg-amber-50 text-amber-700',
      ink: 'bg-ink-50 text-ink-500',
    }[this.tone()];
  }
}
