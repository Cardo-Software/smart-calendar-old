import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Esqueletos de carga.
 *
 * Mientras la API responde, la página dibuja la silueta de lo que va a
 * aparecer en vez de la palabra "Cargando…": así el alto no salta cuando
 * llegan los datos y la espera se siente parte de la interfaz y no una
 * pausa en blanco.
 *
 * Las siluetas usan la utilidad `neu-skeleton` (hueco hundido con un brillo
 * que lo recorre), de modo que pertenecen al mismo material que el resto.
 *
 * Cada componente deja el layout fuera: quien lo usa le pasa las mismas
 * clases de rejilla o columna que lleva la lista real, para que la silueta
 * caiga exactamente donde caerán las tarjetas.
 */

/** Repite `count` veces sin necesidad de un array en cada plantilla. */
function placeholders(count: number): readonly number[] {
  return Array.from({ length: count }, (_, index) => index);
}

/** Tarjetas en fila: avatar redondo y dos líneas de texto. */
@Component({
  selector: 'app-skeleton-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', 'aria-label': 'Cargando…' },
  template: `
    @for (row of items(); track row) {
      <div class="neu-card flex items-center gap-3 rounded-2xl p-4">
        <span class="neu-skeleton h-11 w-11 shrink-0 rounded-full"></span>
        <div class="flex min-w-0 flex-1 flex-col gap-2">
          <span class="neu-skeleton h-3.5 w-2/3 rounded-full"></span>
          <span class="neu-skeleton h-3 w-1/3 rounded-full"></span>
        </div>
      </div>
    }
  `,
})
export class SkeletonRowsComponent {
  readonly count = input(3);
  protected readonly items = computed(() => placeholders(this.count()));
}

/** Tarjetas con foto: el hueco de la imagen y dos líneas debajo. */
@Component({
  selector: 'app-skeleton-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', 'aria-label': 'Cargando…' },
  template: `
    @for (card of items(); track card) {
      <div class="neu-card flex flex-col overflow-hidden rounded-2xl">
        <span class="neu-skeleton block aspect-[4/5] w-full"></span>
        <div class="flex flex-col gap-2 p-3">
          <span class="neu-skeleton h-3.5 w-3/4 rounded-full"></span>
          <span class="neu-skeleton h-3 w-1/2 rounded-full"></span>
        </div>
      </div>
    }
  `,
})
export class SkeletonCardsComponent {
  readonly count = input(4);
  protected readonly items = computed(() => placeholders(this.count()));
}

/** Formulario: pares de etiqueta y campo, más el botón de guardar. */
@Component({
  selector: 'app-skeleton-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', 'aria-label': 'Cargando…', class: 'flex flex-col gap-4' },
  template: `
    @for (field of items(); track field) {
      <div class="flex flex-col gap-2">
        <span class="neu-skeleton h-3 w-24 rounded-full"></span>
        <span class="neu-skeleton block h-10 w-full rounded-[0.85rem]"></span>
      </div>
    }
    <span class="neu-skeleton mt-2 block h-11 w-36 rounded-full"></span>
  `,
})
export class SkeletonFormComponent {
  readonly fields = input(3);
  protected readonly items = computed(() => placeholders(this.fields()));
}

/** Píldoras en fila o en rejilla: servicios, horas disponibles. */
@Component({
  selector: 'app-skeleton-pills',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', 'aria-label': 'Cargando…' },
  template: `
    @for (pill of items(); track pill) {
      <span class="neu-skeleton block h-10 rounded-full"></span>
    }
  `,
})
export class SkeletonPillsComponent {
  readonly count = input(6);
  protected readonly items = computed(() => placeholders(this.count()));
}

/**
 * Barras sueltas, sin tarjeta alrededor: filas de una tabla, párrafos o los
 * huecos de una galería. El alto y la rejilla los pone quien la usa, con las
 * mismas clases que lleva el contenido real.
 */
@Component({
  selector: 'app-skeleton-lines',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', 'aria-label': 'Cargando…' },
  template: `
    @for (line of items(); track line) {
      <span class="neu-skeleton block h-4"></span>
    }
  `,
})
export class SkeletonLinesComponent {
  readonly count = input(3);
  protected readonly items = computed(() => placeholders(this.count()));
}
