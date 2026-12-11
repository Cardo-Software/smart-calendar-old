import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Hueco vacío con icono, título y texto; el contenido proyectado es la acción. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sc-card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span
        class="bg-canvas text-ink-300 mb-1 flex h-12 w-12 items-center justify-center rounded-2xl text-xl"
      >
        <i [class]="icon()" aria-hidden="true"></i>
      </span>
      <p class="text-ink-500 font-semibold">{{ title() }}</p>
      @if (description()) {
        <p class="text-ink-300 max-w-sm text-sm">{{ description() }}</p>
      }
      <div class="mt-2 empty:hidden"><ng-content /></div>
    </div>
  `,
})
export class EmptyState {
  readonly icon = input('pi pi-inbox');
  readonly title = input.required<string>();
  readonly description = input<string | null>(null);
}
