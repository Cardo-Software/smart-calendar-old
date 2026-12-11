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

import {
  ELEMENT_LABELS,
  asLine,
  isLine,
  seatCapacity,
} from '../../../core/domain/resources/floor-plan';
import type {
  FloorElement,
  FloorElementKind,
  TablePlacement,
} from '../../../core/domain/resources/floor-plans.models';
import {
  ELEMENT_SHADOW,
  ELEMENT_TEXTURE,
  type PlaceSetting,
  elementDecor,
  ellipsePath,
  rectPath,
  tableSettings,
} from './floor-plan-decor';

/**
 * Cómo se pinta una mesa: en el editor (`idle`, `selected`, `conflict`) o
 * en la reserva (`free`, `chosen`, `busy`, `small`).
 */
export type PlanTableTone = 'idle' | 'selected' | 'conflict' | 'free' | 'chosen' | 'busy' | 'small';

export interface CanvasTable {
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

export interface PlanPress {
  event: PointerEvent;
  /** Mesa (id) o elemento (índice). */
  table?: string;
  element?: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Chair extends Box {
  /** El respaldo, del lado contrario a la mesa. */
  back: Box;
  transform: string | null;
  /** El plato de quien se sienta ahí. */
  place: PlaceSetting;
}

/** Ancho y fondo de una silla y grueso del respaldo, en celdas (una celda ≈ 50 cm). */
const CHAIR = { w: 0.42, d: 0.22, back: 0.075 } as const;
/** Del borde de la mesa al centro del plato. */
const PLATE_IN = 0.25;

/** Repartidas a lo largo de un lado: `count` sillas centradas en su tramo. */
function along(start: number, length: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => start + (length * (i + 0.5)) / count);
}

/**
 * `count` puntos a la misma distancia uno de otro sobre el borde de una
 * elipse, empezando arriba: el ángulo de cada uno (paramétrico).
 */
function evenlyAround(a: number, b: number, count: number): number[] {
  const steps = 720;
  const angles: number[] = [];
  const lengths: number[] = [0];

  for (let i = 0; i <= steps; i++) angles.push(-Math.PI / 2 + (2 * Math.PI * i) / steps);
  for (let i = 1; i <= steps; i++) {
    const [t0, t1] = [angles[i - 1], angles[i]];
    lengths.push(
      lengths[i - 1] +
        Math.hypot(a * (Math.cos(t1) - Math.cos(t0)), b * (Math.sin(t1) - Math.sin(t0))),
    );
  }

  const total = lengths[steps];
  let i = 0;
  return Array.from({ length: count }, (_, n) => {
    const target = (total * n) / count;
    while (i < steps && lengths[i + 1] < target) i++;
    const span = lengths[i + 1] - lengths[i] || 1;
    return angles[i] + ((target - lengths[i]) / span) * (angles[i + 1] - angles[i]);
  });
}

/** Reparte las sillas en los lados, de a una, sin pasar de lo que cabe en cada uno. */
function shareSeats(seats: number, room: number[], order: number[][]): number[] {
  const counts = room.map(() => 0);
  let left = seats;

  for (const group of order) {
    while (left > 0 && group.some((side) => counts[side] < room[side])) {
      for (const side of group) {
        if (left > 0 && counts[side] < room[side]) {
          counts[side]++;
          left--;
        }
      }
    }
  }

  return counts;
}

/**
 * Las sillas de una mesa, dibujadas en la franja entre su lugar y su tabla:
 * una por persona, sólo las que caben sin amontonarse. Redonda: parejas
 * alrededor. Cuadrada o rectangular: en los cuatro lados, cabeceras incluidas.
 */
export function chairsAround(
  placement: TablePlacement,
  capacity: number | null,
  inset: number,
): Chair[] {
  const room = seatCapacity(placement, inset);
  const { x, y, w, h, shape } = placement;
  const body = { x: x + inset, y: y + inset, w: w - inset * 2, h: h - inset * 2 };
  const gap = 0.04;

  if (shape === 'ROUND') {
    const seats = Math.min(capacity ?? 0, room.around);
    if (seats < 1) return [];

    const cx = x + w / 2;
    const cy = y + h / 2;
    const [a, b] = [body.w / 2, body.h / 2];

    return evenlyAround(a, b, seats).map((angle) => {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      // Hacia afuera del borde, aunque la mesa sea ovalada.
      const length = Math.hypot(cos / a, sin / b);
      const [nx, ny] = [cos / a / length, sin / b / length];
      const [ex, ey] = [cx + a * cos, cy + b * sin];
      const px = ex + (gap + CHAIR.d / 2) * nx;
      const py = ey + (gap + CHAIR.d / 2) * ny;
      const degrees = (Math.atan2(ny, nx) * 180) / Math.PI + 90;
      const seat = { x: px - CHAIR.w / 2, y: py - CHAIR.d / 2, w: CHAIR.w, h: CHAIR.d };

      // Girada como la de arriba: el respaldo queda hacia afuera.
      return {
        ...seat,
        back: { ...seat, h: CHAIR.back },
        transform: `rotate(${degrees} ${px} ${py})`,
        place: { x: ex - PLATE_IN * nx, y: ey - PLATE_IN * ny, dx: -nx, dy: -ny },
      };
    });
  }

  const top = (cx: number): Chair => {
    const seat = { x: cx - CHAIR.w / 2, y: body.y - gap - CHAIR.d, w: CHAIR.w, h: CHAIR.d };
    return {
      ...seat,
      back: { ...seat, h: CHAIR.back },
      transform: null,
      place: { x: cx, y: body.y + PLATE_IN, dx: 0, dy: 1 },
    };
  };
  const bottom = (cx: number): Chair => {
    const seat = { ...top(cx), y: body.y + body.h + gap };
    return {
      ...seat,
      back: { ...seat.back, y: seat.y + CHAIR.d - CHAIR.back },
      place: { x: cx, y: body.y + body.h - PLATE_IN, dx: 0, dy: -1 },
    };
  };
  const left = (cy: number): Chair => {
    const seat = { x: body.x - gap - CHAIR.d, y: cy - CHAIR.w / 2, w: CHAIR.d, h: CHAIR.w };
    return {
      ...seat,
      back: { ...seat, w: CHAIR.back },
      transform: null,
      place: { x: body.x + PLATE_IN, y: cy, dx: 1, dy: 0 },
    };
  };
  const right = (cy: number): Chair => {
    const seat = { ...left(cy), x: body.x + body.w + gap };
    return {
      ...seat,
      back: { ...seat.back, x: seat.x + CHAIR.d - CHAIR.back },
      place: { x: body.x + body.w - PLATE_IN, y: cy, dx: -1, dy: 0 },
    };
  };

  // Arriba, abajo, izquierda, derecha: se usan los cuatro lados, de a una
  // silla por vuelta (los largos primero en cada vuelta); cuando una cabecera
  // se llena, el resto sigue en los lados largos.
  const sides = [room.top, room.bottom, room.left, room.right];
  const order = w >= h ? [[0, 1, 2, 3]] : [[2, 3, 0, 1]];
  const total = sides.reduce((sum, value) => sum + value, 0);
  const [nTop, nBottom, nLeft, nRight] = shareSeats(Math.min(capacity ?? 0, total), sides, order);

  return [
    ...along(body.x, body.w, nTop).map(top),
    ...along(body.x, body.w, nBottom).map(bottom),
    ...along(body.y, body.h, nLeft).map(left),
    ...along(body.y, body.h, nRight).map(right),
  ];
}

const ELEMENT_TONE: Record<FloorElementKind, string> = {
  WALL: 'el-wall',
  DOOR: 'el-door',
  WINDOW: 'el-window',
  BAR: 'el-bar',
  KITCHEN: 'el-kitchen',
  RESTROOM: 'el-restroom',
  PLANT: 'el-plant',
  LABEL: 'el-label',
};

/** Grueso con que se ve una línea: pared de 15 cm, ventana de 12 (una celda ≈ 50 cm). */
const LINE_THICKNESS: Partial<Record<FloorElementKind, number>> = { WALL: 0.3, WINDOW: 0.24 };
/** Lo que se agarra de una línea: apenas más que lo que se ve. */
const LINE_HIT = 0.44;

/**
 * Una franja de `thick` a lo largo de una línea: centrada en su raya, o hacia
 * adentro si la raya es el borde del plano (sigue al muro de afuera).
 */
function band({ x, y, w, h }: Box, thick: number, cols: number, rows: number): Box {
  const across = (at: number, max: number): number =>
    at <= 0 ? 0 : at >= max ? max - thick : at - thick / 2;

  return h === 0 ? { x, y: across(y, rows), w, h: thick } : { x: across(x, cols), y, w: thick, h };
}

/** Fondos oscuros: su texto va claro. */
const DARK_ELEMENTS = new Set<FloorElementKind>(['WALL', 'BAR']);

/** Lo que se define en el `<defs>` del lienzo: texturas, materiales y sombras. */
const MATERIALS = [
  'planks',
  'grain',
  'grain-light',
  'hatch',
  'tiles',
  'small-tiles',
  'wood-top',
  'wood-dark',
  'chair-wood',
  'cushion',
  'cushion-brand',
  'cloth',
  'steel',
  'basin',
  'stove',
  'glass',
  'porcelain',
  'terracotta',
  'leaf',
  'leaf-dark',
  'wall',
  'stone',
] as const;
type Material = (typeof MATERIALS)[number];

/** Ids distintos por lienzo: puede haber más de uno en la página. */
let canvasCount = 0;

/**
 * El plano de un lienzo dibujado en SVG, como se ve desde arriba: piso de
 * duela, lo fijo del local y las mesas puestas. No guarda estado: el editor
 * y la reserva le dicen qué pintar y reciben los toques. Mide en celdas
 * (`viewBox` = columnas × filas) y se dibuja a `cellSize` px por celda.
 */
@Component({
  selector: 'app-floor-plan-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floor-plan-canvas.html',
  styleUrl: './floor-plan-canvas.css',
})
export class FloorPlanCanvas {
  readonly cols = input.required<number>();
  readonly rows = input.required<number>();
  readonly tables = input.required<readonly CanvasTable[]>();
  readonly elements = input<readonly FloorElement[]>([]);
  /** Píxeles por celda. */
  readonly cellSize = input(32);
  /**
   * Se ajusta al ancho disponible (como mucho `cellSize` por celda), en vez
   * de medir fijo y desplazarse. Lo usa la reserva.
   */
  readonly fit = input(false);
  readonly ariaLabel = input('Plano del restaurante');
  /** Editor: todo se arrastra y se elige. */
  readonly editable = input(false);
  readonly showGrid = input(true);
  readonly selectedElement = input<number | null>(null);
  /** Elementos encimados con algo o fuera del lienzo: van en rojo. */
  readonly elementsInConflict = input<ReadonlySet<number>>(new Set());

  /** Se presionó una mesa o un elemento (para arrastrar). */
  readonly pressed = output<PlanPress>();
  /** Se tocó el fondo: nada elegido. */
  readonly backgroundPressed = output<void>();
  /** Se eligió una mesa con un toque o con el teclado. */
  readonly tableActivated = output<string>();
  readonly elementActivated = output<number>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');

  private readonly uid = `plan-${++canvasCount}`;
  /** Ids del `<defs>`; el CSS los usa como `var(--m-<material>)`. */
  protected readonly ids = {
    ...(Object.fromEntries(MATERIALS.map((name) => [name, `${this.uid}-${name}`])) as Record<
      Material,
      string
    >),
    shadow: `${this.uid}-shadow`,
    soft: `${this.uid}-soft`,
  };
  protected readonly materials = Object.fromEntries(
    MATERIALS.map((name) => [`--m-${name}`, `url(#${this.ids[name]})`]),
  );
  protected readonly filters = {
    shadow: `url(#${this.ids.shadow})`,
    soft: `url(#${this.ids.soft})`,
  };
  /** Lo que mide de verdad una celda en pantalla (cambia con `fit`). */
  private readonly renderedCell = signal<number | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const svg = this.svg().nativeElement;
      const observer = new ResizeObserver(() =>
        this.renderedCell.set(svg.getBoundingClientRect().width / (this.cols() + 0.2)),
      );

      observer.observe(svg);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected readonly viewBox = computed(
    () => `-0.1 -0.1 ${this.cols() + 0.2} ${this.rows() + 0.2}`,
  );
  protected readonly colLines = computed(() =>
    Array.from({ length: this.cols() - 1 }, (_, i) => i + 1),
  );
  protected readonly rowLines = computed(() =>
    Array.from({ length: this.rows() - 1 }, (_, i) => i + 1),
  );

  protected readonly drawnElements = computed(() =>
    this.elements()
      .map((source, index) => {
        const [cols, rows] = [this.cols(), this.rows()];
        // Paredes y ventanas de antes (una celda de grueso) también se ven como línea.
        const element = asLine(source, cols, rows);
        const line = isLine(element);
        // Una línea no lleva nombre: no cabe y se reconoce sola.
        const text = line
          ? ''
          : element.label || (element.kind === 'PLANT' ? '' : ELEMENT_LABELS[element.kind]);
        const texture = ELEMENT_TEXTURE[element.kind];
        const cell = {
          x: element.x + 0.04,
          y: element.y + 0.04,
          w: element.w - 0.08,
          h: element.h - 0.08,
        };
        const box = line ? band(element, LINE_THICKNESS[element.kind] ?? 0.3, cols, rows) : cell;

        return {
          ...element,
          tone: line ? 'el-hit' : ELEMENT_TONE[element.kind],
          body: line ? ELEMENT_TONE[element.kind] : null,
          // Lo que se toca: la caja, o una franja delgada si es línea.
          hit: line ? band(element, LINE_HIT, cols, rows) : cell,
          box,
          texture: texture ? `url(#${this.ids[texture]})` : null,
          shadow: ELEMENT_SHADOW.has(element.kind),
          decor: elementDecor(element.kind, line ? box : element),
          onDark: DARK_ELEMENTS.has(element.kind),
          text,
          aria: `${ELEMENT_LABELS[element.kind]}${element.label ? ': ' + element.label : ''}`,
          cx: element.x + element.w / 2,
          cy: element.y + element.h / 2,
          vertical: element.h > element.w,
          // El lugar en el plano, aunque se dibuje en otro orden.
          index,
          line,
          outside: this.elementsInConflict().has(index),
          selected: this.selectedElement() === index,
        };
      })
      // Paredes y ventanas al último: la cocina o los baños pegados a ellas no las tapan.
      .sort((a, b) => Number(a.line) - Number(b.line)),
  );

  protected readonly drawnTables = computed(() => {
    // Con celdas chicas (teléfono) sólo cabe el número de la mesa.
    const cell = this.fit() ? (this.renderedCell() ?? this.cellSize()) : this.cellSize();
    const compact = cell < 26;
    // Sillas y platos sólo se distinguen con celdas de cierto tamaño.
    const withChairs = cell >= 16;
    const withSettings = cell >= 24;
    const inset = withChairs ? 0.3 : 0.14;

    return this.tables().map((table) => {
      const { x, y, w, h, shape } = table.placement;
      const round = shape === 'ROUND';
      const top = { x: x + inset, y: y + inset, w: w - inset * 2, h: h - inset * 2 };
      const cx = x + w / 2;
      const cy = y + h / 2;
      const radius = shape === 'SQUARE' ? 0.14 : 0.22;
      const chairs = withChairs ? chairsAround(table.placement, table.capacity, inset) : [];
      const label = compact ? (table.name.match(/\d+/)?.[0] ?? table.name.slice(0, 2)) : table.name;
      // Con la mesa puesta, las sillas ya dicen cuántos caben; el número sólo si sobra lugar.
      const showCapacity =
        !compact && table.capacity !== null && Math.min(w, h) >= (withSettings ? 3 : 2);
      const pillW = label.length * 0.2 + 0.3;
      const pillH = showCapacity ? 0.74 : 0.46;
      const inner = (by: number): string =>
        round
          ? ellipsePath(cx, cy, top.w / 2 - by, top.h / 2 - by)
          : rectPath(top.x + by, top.y + by, top.w - by * 2, top.h - by * 2, radius - by);

      return {
        ...table,
        chairs,
        halo: round
          ? ellipsePath(cx, cy, w / 2 - 0.04, h / 2 - 0.04)
          : rectPath(x + 0.04, y + 0.04, w - 0.08, h - 0.08, 0.3),
        top: inner(0),
        cloth: inner(0.07),
        settings: withSettings && chairs.length ? tableSettings(chairs.map((c) => c.place)) : null,
        cx,
        cy,
        label,
        showCapacity,
        pill: { x: cx - pillW / 2, y: cy - pillH / 2, w: pillW, h: pillH },
        nameY: showCapacity ? cy - 0.13 : cy,
        capY: cy + 0.19,
      };
    });
  });

  /** Dónde queda en la pantalla un punto del lienzo (en celdas). */
  toScreen(x: number, y: number): { x: number; y: number } {
    const matrix = this.svg().nativeElement.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const point = new DOMPoint(x, y).matrixTransform(matrix);
    return { x: point.x, y: point.y };
  }

  /** El punto de la pantalla en celdas del lienzo (con decimales). */
  toCell(clientX: number, clientY: number): { x: number; y: number } {
    const svg = this.svg().nativeElement;
    const matrix = svg.getScreenCTM();

    if (!matrix) return { x: 0, y: 0 };

    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());

    return { x: point.x, y: point.y };
  }

  protected pressTable(event: PointerEvent, id: string): void {
    event.stopPropagation();
    this.pressed.emit({ event, table: id });
  }

  protected pressElement(event: PointerEvent, index: number): void {
    if (!this.editable()) return;
    event.stopPropagation();
    this.pressed.emit({ event, element: index });
  }

  protected onBackground(event: PointerEvent): void {
    if (
      event.target === this.svg().nativeElement ||
      (event.target as Element).classList.contains('room')
    ) {
      this.backgroundPressed.emit();
    }
  }

  protected activateTable(table: CanvasTable): void {
    if (table.interactive || this.editable()) this.tableActivated.emit(table.id);
  }

  protected activateElement(index: number): void {
    if (this.editable()) this.elementActivated.emit(index);
  }
}
