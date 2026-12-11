import type {
  CellBox,
  FloorElement,
  FloorElementKind,
  TablePlacement,
} from '../../api/floor-plans.types';

/**
 * La geometría del plano, en celdas (una ≈ 50 cm): dónde va cada silla y
 * cómo se dibuja una pared o una ventana. Son las mismas reglas que la web,
 * para que el dueño vea en el teléfono lo que armó en la computadora.
 */

/**
 * Cada persona necesita 0.8 celdas (≈ 40 cm) del borde de la mesa, y la
 * tabla queda 0.3 celdas adentro de su lugar: ahí van las sillas.
 */
export const SEAT = { pitch: 0.8, inset: 0.3 } as const;

/** Ancho y fondo de una silla y grueso de su respaldo, en celdas. */
export const CHAIR = { w: 0.42, d: 0.22, back: 0.075 } as const;

/** Del borde de la mesa al centro del plato. */
const PLATE_IN = 0.25;

/** Una mesa con sillas mide al menos 2 celdas por lado (1 m con sus sillas). */
const SEATED_MIN_SIDE = 2;

/** Entre el borde de la mesa y la silla. */
const CHAIR_GAP = 0.04;

/** Paredes y ventanas son líneas sobre la raya entre dos celdas. */
const LINE_KINDS: ReadonlySet<FloorElementKind> = new Set(['WALL', 'WINDOW']);

/** Grueso con que se ve una línea: pared de 15 cm, ventana de 12. */
const LINE_THICKNESS: Partial<Record<FloorElementKind, number>> = {
  WALL: 0.3,
  WINDOW: 0.24,
};

/** Dónde come quien se sienta en una silla: el plato y hacia dónde mira. */
export interface PlaceSetting {
  x: number;
  y: number;
  /** Hacia el centro de la mesa (vector unitario). */
  dx: number;
  dy: number;
}

/**
 * Una silla, dibujada como si estuviera arriba de la mesa (`x`…`h`, con el
 * respaldo arriba) y girada `degrees` sobre su centro hasta su lugar.
 */
export interface Chair extends CellBox {
  cx: number;
  cy: number;
  degrees: number;
  /** El respaldo, del lado contrario a la mesa (antes de girar). */
  back: CellBox;
  place: PlaceSetting;
}

export interface SeatRoom {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Alrededor, si es redonda. */
  around: number;
}

/** Cuántas sillas caben en un tramo de mesa sin amontonarse. */
function seatsAlong(length: number): number {
  return Math.max(0, Math.floor(length / SEAT.pitch + 1e-6));
}

/** Perímetro de una elipse de semiejes a y b (Ramanujan). */
function ellipsePerimeter(a: number, b: number): number {
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

/** Cuántas sillas caben en cada lado de la mesa, o alrededor si es redonda. */
export function seatRoom(
  { w, h, shape }: Pick<TablePlacement, 'w' | 'h' | 'shape'>,
  inset: number = SEAT.inset,
): SeatRoom {
  const none = { top: 0, bottom: 0, left: 0, right: 0, around: 0 };
  if (Math.min(w, h) < SEATED_MIN_SIDE) return none;

  const bodyW = w - inset * 2;
  const bodyH = h - inset * 2;

  if (shape === 'ROUND') {
    return {
      ...none,
      around: seatsAlong(ellipsePerimeter(bodyW / 2, bodyH / 2)),
    };
  }

  const across = seatsAlong(bodyW);
  const down = seatsAlong(bodyH);
  return { top: across, bottom: across, left: down, right: down, around: 0 };
}

/** `count` puntos repartidos en un tramo, cada uno al centro del suyo. */
function along(start: number, length: number, count: number): number[] {
  return Array.from(
    { length: count },
    (_, i) => start + (length * (i + 0.5)) / count,
  );
}

/**
 * Reparte las sillas de a una por vuelta en los cuatro lados (en el orden
 * dado), sin pasar de lo que cabe en cada uno.
 */
function shareSeats(seats: number, room: number[], order: number[]): number[] {
  const counts = room.map(() => 0);
  let left = seats;

  while (left > 0 && order.some((side) => counts[side] < room[side])) {
    for (const side of order) {
      if (left > 0 && counts[side] < room[side]) {
        counts[side]++;
        left--;
      }
    }
  }

  return counts;
}

/**
 * Ángulos (paramétricos) de `count` puntos a la misma distancia uno de otro
 * sobre el borde de una elipse, empezando arriba.
 */
function evenlyAround(a: number, b: number, count: number): number[] {
  const steps = 360;
  const angles: number[] = [];
  const lengths: number[] = [0];

  for (let i = 0; i <= steps; i++) {
    angles.push(-Math.PI / 2 + (2 * Math.PI * i) / steps);
  }
  for (let i = 1; i <= steps; i++) {
    const [t0, t1] = [angles[i - 1], angles[i]];
    lengths.push(
      lengths[i - 1] +
        Math.hypot(
          a * (Math.cos(t1) - Math.cos(t0)),
          b * (Math.sin(t1) - Math.sin(t0)),
        ),
    );
  }

  const total = lengths[steps];
  let i = 0;
  return Array.from({ length: count }, (_, n) => {
    const target = (total * n) / count;
    while (i < steps && lengths[i + 1] < target) i++;
    const span = lengths[i + 1] - lengths[i] || 1;
    return (
      angles[i] + ((target - lengths[i]) / span) * (angles[i + 1] - angles[i])
    );
  });
}

/**
 * Las sillas de una mesa: una por persona, sólo las que caben sin
 * amontonarse. Redonda: parejas alrededor. Cuadrada o rectangular: en los
 * cuatro lados, cabeceras incluidas, los largos primero en cada vuelta.
 */
export function chairsAround(
  placement: TablePlacement,
  capacity: number | null,
): Chair[] {
  const inset = SEAT.inset;
  const room = seatRoom(placement, inset);
  const { x, y, w, h, shape } = placement;
  const body = {
    x: x + inset,
    y: y + inset,
    w: w - inset * 2,
    h: h - inset * 2,
  };
  const out = CHAIR_GAP + CHAIR.d / 2;

  // Una silla en el punto (ex, ey) del borde, mirando hacia afuera (nx, ny).
  const chair = (ex: number, ey: number, nx: number, ny: number): Chair => {
    const [cx, cy] = [ex + out * nx, ey + out * ny];
    const seat = {
      x: cx - CHAIR.w / 2,
      y: cy - CHAIR.d / 2,
      w: CHAIR.w,
      h: CHAIR.d,
    };

    return {
      ...seat,
      cx,
      cy,
      degrees: (Math.atan2(ny, nx) * 180) / Math.PI + 90,
      back: { ...seat, h: CHAIR.back },
      place: { x: ex - PLATE_IN * nx, y: ey - PLATE_IN * ny, dx: -nx, dy: -ny },
    };
  };

  if (shape === 'ROUND') {
    const seats = Math.min(capacity ?? 0, room.around);
    if (seats < 1) return [];

    const [a, b] = [body.w / 2, body.h / 2];
    const [cx, cy] = [x + w / 2, y + h / 2];

    return evenlyAround(a, b, seats).map((angle) => {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      // Hacia afuera del borde, aunque la mesa sea ovalada.
      const length = Math.hypot(cos / a, sin / b);
      const [nx, ny] = [cos / a / length, sin / b / length];
      return chair(cx + a * cos, cy + b * sin, nx, ny);
    });
  }

  const sides = [room.top, room.bottom, room.left, room.right];
  const order = w >= h ? [0, 1, 2, 3] : [2, 3, 0, 1];
  const total = sides.reduce((sum, value) => sum + value, 0);
  const [top, bottom, left, right] = shareSeats(
    Math.min(capacity ?? 0, total),
    sides,
    order,
  );

  return [
    ...along(body.x, body.w, top).map((cx) => chair(cx, body.y, 0, -1)),
    ...along(body.x, body.w, bottom).map((cx) =>
      chair(cx, body.y + body.h, 0, 1),
    ),
    ...along(body.y, body.h, left).map((cy) => chair(body.x, cy, -1, 0)),
    ...along(body.y, body.h, right).map((cy) =>
      chair(body.x + body.w, cy, 1, 0),
    ),
  ];
}

export function isLineKind(kind: FloorElementKind): boolean {
  return LINE_KINDS.has(kind);
}

/**
 * Una pared o ventana de antes, que ocupaba una celda de grueso, pasa a
 * línea: sobre el borde si estaba pegada a él; si no, sobre su raya de arriba
 * (o de la izquierda). Lo demás queda igual.
 */
export function asLine(
  element: FloorElement,
  cols: number,
  rows: number,
): FloorElement {
  if (!isLineKind(element.kind) || element.w === 0 || element.h === 0) {
    return element;
  }

  if (element.w >= element.h) {
    const y = element.y + element.h >= rows && element.y > 0 ? rows : element.y;
    return { ...element, y, h: 0 };
  }

  const x = element.x + element.w >= cols && element.x > 0 ? cols : element.x;
  return { ...element, x, w: 0 };
}

/**
 * Lo que se dibuja de un elemento: una línea se vuelve una franja de su
 * grueso, centrada en su raya o hacia adentro si es el borde del plano.
 */
export function elementBox(
  source: FloorElement,
  cols: number,
  rows: number,
): CellBox {
  const element = asLine(source, cols, rows);
  const thick = LINE_THICKNESS[element.kind];
  if (!thick || (element.w !== 0 && element.h !== 0)) return element;

  const across = (at: number, max: number): number =>
    at <= 0 ? 0 : at >= max ? max - thick : at - thick / 2;
  const { x, y, w, h } = element;

  return h === 0
    ? { x, y: across(y, rows), w, h: thick }
    : { x: across(x, cols), y, w: thick, h };
}
