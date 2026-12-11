import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import type {
  CellBox,
  FloorElement,
  FloorElementKind,
  TablePlacement,
} from '../../api/floor-plans.types';
import {
  type DecorMaterial,
  ELEMENT_SHADOW,
  ELEMENT_TEXTURE,
  elementDecor,
  ellipsePath,
  rectPath,
  tableSettings,
} from '../utils/floor-plan-decor';
import {
  SEAT,
  asLine,
  chairsAround,
  elementBox,
  isLineKind,
} from '../utils/floor-plan-geometry';

/**
 * Cómo se pinta una mesa: en el panel del dueño (`idle`) o en la reserva
 * (`free`, `chosen`, `busy` —ocupada a esa hora—, `small` —no caben—).
 */
export type PlanTableTone = 'idle' | 'free' | 'chosen' | 'busy' | 'small';

export interface PlanTable {
  id: string;
  name: string;
  capacity: number | null;
  placement: TablePlacement;
  tone: PlanTableTone;
  /** Lo que lee un lector de pantalla. */
  ariaLabel: string;
  /** Se puede tocar (en la reserva, sólo las libres). */
  interactive: boolean;
}

/** Un degradado del `<defs>`: sus paradas nombran colores de `$plan-materials`. */
interface Gradient {
  name: string;
  radial?: { cx: number; cy: number; r: number };
  linear?: { x1: number; y1: number; x2: number; y2: number };
  /** [posición, color, opacidad]; `brand` es el color del giro. */
  stops: readonly [number, string, number?][];
}

const DOWN = { x1: 0, y1: 0, x2: 0, y2: 1 };
const DIAGONAL = { x1: 0, y1: 0, x2: 1, y2: 1 };
const LIT = { cx: 0.4, cy: 0.35, r: 0.75 };

/** Los mismos materiales que la web: madera, tapiz, acero, vidrio, barro… */
const GRADIENTS: readonly Gradient[] = [
  {
    name: 'wood-top',
    radial: LIT,
    stops: [
      [0, 'wood-top-1'],
      [0.6, 'wood-top-2'],
      [1, 'wood-top-3'],
    ],
  },
  {
    name: 'wood-dark',
    linear: DOWN,
    stops: [
      [0, 'wood-dark-1'],
      [0.55, 'wood-dark-2'],
      [1, 'wood-dark-3'],
    ],
  },
  {
    name: 'chair-wood',
    linear: DIAGONAL,
    stops: [
      [0, 'chair-wood-1'],
      [1, 'chair-wood-2'],
    ],
  },
  {
    name: 'cushion',
    radial: { cx: 0.5, cy: 0.45, r: 0.7 },
    stops: [
      [0, 'cushion-1'],
      [1, 'cushion-2'],
    ],
  },
  {
    name: 'cushion-brand',
    radial: { cx: 0.5, cy: 0.45, r: 0.7 },
    stops: [
      [0, 'brand', 0.7],
      [1, 'brand', 1],
    ],
  },
  {
    name: 'cloth',
    radial: { cx: 0.42, cy: 0.38, r: 0.8 },
    stops: [
      [0, 'brand', 0.78],
      [0.7, 'brand', 0.92],
      [1, 'brand', 1],
    ],
  },
  {
    name: 'steel',
    linear: DIAGONAL,
    stops: [
      [0, 'steel-1'],
      [0.45, 'steel-2'],
      [0.55, 'steel-3'],
      [1, 'steel-4'],
    ],
  },
  {
    name: 'basin',
    radial: { cx: 0.5, cy: 0.5, r: 0.6 },
    stops: [
      [0, 'basin-1'],
      [1, 'basin-2'],
    ],
  },
  {
    name: 'stove',
    linear: DIAGONAL,
    stops: [
      [0, 'stove-1'],
      [1, 'stove-2'],
    ],
  },
  {
    name: 'glass',
    linear: DIAGONAL,
    stops: [
      [0, 'glass-1'],
      [0.5, 'glass-2'],
      [1, 'glass-3'],
    ],
  },
  {
    name: 'porcelain',
    radial: LIT,
    stops: [
      [0, 'porcelain-1'],
      [1, 'porcelain-2'],
    ],
  },
  {
    name: 'terracotta',
    radial: LIT,
    stops: [
      [0, 'terracotta-1'],
      [1, 'terracotta-2'],
    ],
  },
  {
    name: 'leaf',
    radial: { cx: 0.3, cy: 0.5, r: 0.8 },
    stops: [
      [0, 'leaf-1'],
      [1, 'leaf-2'],
    ],
  },
  {
    name: 'leaf-dark',
    radial: { cx: 0.3, cy: 0.5, r: 0.8 },
    stops: [
      [0, 'leaf-dark-1'],
      [1, 'leaf-dark-2'],
    ],
  },
  {
    name: 'wall',
    linear: DOWN,
    stops: [
      [0, 'wall-1'],
      [0.5, 'wall-2'],
      [1, 'wall-3'],
    ],
  },
  {
    name: 'stone',
    linear: DIAGONAL,
    stops: [
      [0, 'stone-1'],
      [1, 'stone-2'],
    ],
  },
];

/** Las piezas del `<defs>`: degradados, texturas (`<pattern>`) y sombras. */
const DEFS = [
  ...GRADIENTS.map((gradient) => gradient.name),
  'planks',
  'grain',
  'grain-light',
  'hatch',
  'tiles',
  'small-tiles',
  'shadow',
  'soft',
];

/** Lo que lleva su propio material de fondo (un degradado del `<defs>`). */
const ELEMENT_FILL: Partial<Record<FloorElementKind, string>> = {
  WALL: 'wall',
  WINDOW: 'glass',
  BAR: 'wood-dark',
};

/** Los trazos de los dibujos que se rellenan con un degradado del `<defs>`. */
const DECOR_FILL: Partial<Record<DecorMaterial, string>> = {
  stone: 'stone',
  'door-leaf': 'chair-wood',
  steel: 'steel',
  stove: 'stove',
  basin: 'basin',
  porcelain: 'porcelain',
  pot: 'terracotta',
  leaf: 'leaf',
  'leaf-dark': 'leaf-dark',
};

/** El texto de los elementos sin nombre propio. */
const ELEMENT_TEXT: Record<FloorElementKind, string> = {
  WALL: 'Pared',
  DOOR: 'Puerta',
  WINDOW: 'Ventana',
  BAR: 'Barra',
  KITCHEN: 'Cocina',
  RESTROOM: 'Baños',
  PLANT: '',
  LABEL: 'Texto',
};

/** Ancho mínimo de una celda en pantalla: más chico, la mesa no se atina. */
const MIN_CELL_PX = 18;

/** Ids distintos por lienzo: puede haber más de uno en la pantalla. */
let canvasCount = 0;

/**
 * El plano del restaurante como se ve desde arriba, con los mismos
 * materiales que en la web: piso de duela, muros, la barra de madera, la
 * cocina y el baño con sus muebles, y las mesas con sus sillas (y puestas,
 * si la pantalla da para verlo). No edita nada: el dueño lo arma en la web.
 * Si una mesa se puede tocar, avisa cuál con `tablePick`.
 *
 * Se mide en celdas (`viewBox`), así que escala solo al ancho de la
 * pantalla; en un salón muy grande no se encoge de más y se desliza de lado.
 */
@Component({
  selector: 'app-floor-plan-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floor-plan-canvas.component.html',
  styleUrls: ['./floor-plan-canvas.component.scss'],
})
export class FloorPlanCanvasComponent {
  readonly cols = input.required<number>();
  readonly rows = input.required<number>();
  readonly tables = input.required<readonly PlanTable[]>();
  readonly elements = input<readonly FloorElement[]>([]);
  readonly label = input('Plano del restaurante');

  readonly tablePick = output<string>();

  private readonly svg = viewChild<ElementRef<SVGSVGElement>>('svg');

  private readonly uid = `plan-${++canvasCount}`;

  readonly gradients = GRADIENTS;

  /** El id de cada pieza del `<defs>` en este lienzo. */
  readonly ids: Record<string, string> = Object.fromEntries(
    DEFS.map((name) => [name, `${this.uid}-${name}`]),
  );

  /** Para un `fill` o un `filter`: el `url(#…)` de una pieza del `<defs>`. */
  readonly paint: Record<string, string> = Object.fromEntries(
    DEFS.map((name) => [name, `url(#${this.uid}-${name})`]),
  );

  /** Lo que mide de verdad una celda en la pantalla. */
  private readonly renderedCell = signal<number | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const svg = this.svg()?.nativeElement;
      if (!svg || typeof ResizeObserver === 'undefined') return;

      const observer = new ResizeObserver(() =>
        this.renderedCell.set(
          svg.getBoundingClientRect().width / (this.cols() + 0.5),
        ),
      );
      observer.observe(svg);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Un poco de aire alrededor para que las sillas del borde no se corten. */
  readonly viewBox = computed(
    () => `-0.25 -0.25 ${this.cols() + 0.5} ${this.rows() + 0.5}`,
  );

  readonly minWidth = computed(() => this.cols() * MIN_CELL_PX);

  /** Las rayas de la cuadrícula, en un solo trazo. */
  readonly grid = computed(() => {
    const [cols, rows] = [this.cols(), this.rows()];
    const lines: string[] = [];

    for (let x = 1; x < cols; x++) lines.push(`M${x} 0V${rows}`);
    for (let y = 1; y < rows; y++) lines.push(`M0 ${y}H${cols}`);

    return lines.join('');
  });

  readonly drawnElements = computed(() => {
    const [cols, rows] = [this.cols(), this.rows()];

    // Paredes y ventanas al último: la cocina o los baños pegados a ellas no las tapan.
    return this.elements()
      .map((source) => {
        const element = asLine(source, cols, rows);
        const line = isLineKind(element.kind);
        // Lo que no es línea se dibuja un pelo adentro de sus celdas.
        const box = line
          ? elementBox(element, cols, rows)
          : {
              x: element.x + 0.04,
              y: element.y + 0.04,
              w: element.w - 0.08,
              h: element.h - 0.08,
            };
        const fill = ELEMENT_FILL[element.kind];
        const texture = ELEMENT_TEXTURE[element.kind];

        return {
          kind: element.kind,
          box,
          line,
          fill: fill ? this.paint[fill] : null,
          texture: texture ? this.paint[texture] : null,
          shadow: ELEMENT_SHADOW.has(element.kind)
            ? this.paint['shadow']
            : null,
          decor: this.decor(element.kind, box),
          // Una línea no lleva nombre: no cabe y se reconoce sola.
          text: line ? '' : element.label || ELEMENT_TEXT[element.kind],
          onDark: element.kind === 'BAR',
          cx: element.x + element.w / 2,
          cy: element.y + element.h / 2,
          vertical: element.h > element.w,
        };
      })
      .sort((a, b) => Number(a.line) - Number(b.line));
  });

  readonly drawnTables = computed(() => {
    const cell = this.renderedCell() ?? 32;
    // Con celdas chicas sólo cabe el número de la mesa, y la mesa puesta
    // (platos, cubiertos) sólo se distingue con celdas de cierto tamaño.
    const compact = cell < 26;
    const withSettings = cell >= 24;

    return this.tables().map((table) => {
      const { x, y, w, h, shape } = table.placement;
      const round = shape === 'ROUND';
      const inset = SEAT.inset;
      const body = {
        x: x + inset,
        y: y + inset,
        w: w - inset * 2,
        h: h - inset * 2,
      };
      const [cx, cy] = [x + w / 2, y + h / 2];
      const radius = shape === 'SQUARE' ? 0.14 : 0.22;
      const inner = (by: number): string =>
        round
          ? ellipsePath(cx, cy, body.w / 2 - by, body.h / 2 - by)
          : rectPath(
              body.x + by,
              body.y + by,
              body.w - by * 2,
              body.h - by * 2,
              radius - by,
            );
      const chairs = chairsAround(table.placement, table.capacity);
      const text = compact
        ? (table.name.match(/\d+/)?.[0] ?? table.name.slice(0, 2))
        : table.name;
      // Las sillas ya dicen cuántos caben; el número sólo si sobra lugar.
      const showCapacity =
        !compact &&
        table.capacity !== null &&
        Math.min(w, h) >= (withSettings ? 3 : 2);
      const pillW = text.length * 0.2 + 0.3;
      const pillH = showCapacity ? 0.74 : 0.46;

      return {
        ...table,
        cx,
        cy,
        text,
        showCapacity,
        chairs: chairs.map((chair) => ({
          ...chair,
          transform: `rotate(${chair.degrees} ${chair.cx} ${chair.cy})`,
        })),
        spot: round
          ? ellipsePath(cx, cy, w / 2 - 0.04, h / 2 - 0.04)
          : rectPath(x + 0.04, y + 0.04, w - 0.08, h - 0.08, 0.3),
        top: inner(0),
        cloth: inner(0.07),
        settings:
          withSettings && chairs.length
            ? tableSettings(chairs.map((chair) => chair.place))
            : null,
        pill: { x: cx - pillW / 2, y: cy - pillH / 2, w: pillW, h: pillH },
        nameY: showCapacity ? cy - 0.13 : cy,
        capY: cy + 0.19,
      };
    });
  });

  /** El dibujo del elemento, con el material de cada trazo ya resuelto. */
  private decor(kind: FloorElementKind, box: CellBox) {
    const { frame, parts } = elementDecor(kind, box);

    return {
      frame,
      parts: parts.map((part) => {
        const fill = DECOR_FILL[part.part];
        return {
          ...part,
          fill: fill ? this.paint[fill] : null,
          filter: part.shadow ? this.paint['soft'] : null,
        };
      }),
    };
  }

  pick(table: PlanTable): void {
    if (table.interactive) this.tablePick.emit(table.id);
  }

  /** Espacio o Enter sobre una mesa: como tocarla, sin desplazar la página. */
  pickByKey(event: Event, table: PlanTable): void {
    event.preventDefault();
    this.pick(table);
  }
}
