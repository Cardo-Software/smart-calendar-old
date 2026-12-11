import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Marca: cuadro azul con calendario + nombre. `compact` oculta el nombre;
 * `collapsible` sólo lo oculta en pantallas angostas, donde no cabe junto a
 * las acciones de la cabecera.
 */
@Component({
  selector: 'app-brand-logo',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      [routerLink]="link()"
      class="flex items-center gap-2 no-underline"
      [class]="tone() === 'light' ? 'text-white' : 'text-ink-500'"
    >
      <span
        class="bg-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base text-white"
      >
        <i class="pi pi-calendar" aria-hidden="true"></i>
      </span>
      @if (!compact()) {
        <span
          class="font-bold tracking-tight whitespace-nowrap"
          [class.max-sm:sr-only]="collapsible()"
          >Smart Calendar</span
        >
      }
    </a>
  `,
})
export class BrandLogo {
  readonly link = input<string>('/');
  readonly compact = input(false);
  readonly collapsible = input(false);
  readonly tone = input<'light' | 'dark'>('dark');
}
