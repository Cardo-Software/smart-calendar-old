import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Cabecera de pantalla: título, subtítulo y acciones a la derecha. */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        @if (eyebrow()) {
          <p class="sc-eyebrow mb-1">
            {{ eyebrow() }}
          </p>
        }
        <h1 class="text-ink-500 text-2xl font-bold tracking-tight sm:text-[1.75rem]">
          {{ title() }}
        </h1>
        @if (subtitle()) {
          <p class="text-ink-300 mt-1 text-sm">{{ subtitle() }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-2 empty:hidden"><ng-content /></div>
    </header>
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly eyebrow = input<string | null>(null);
}
