import type { TableShape } from '../../../domain/smart_calendar/entities';
import { MAX_TABLE_SIDE } from './floor-plan-limits';

/**
 * Lo que mide una mesa según cuántos caben: la misma cuenta que hace el
 * editor web (`web/.../floor-plan.ts`), para que lo que propone el asistente
 * quede igual que si el dueño pusiera la mesa a mano.
 *
 * Cada persona necesita 0.8 cuadros (≈ 40 cm) del borde de la mesa, y la
 * tabla queda 0.3 cuadros adentro de su lugar (ahí van las sillas).
 */
const SEAT = { pitch: 0.8, inset: 0.3 } as const;
/** Una mesa con sillas mide al menos 2 cuadros por lado (1 m con sus sillas). */
const SEATED_MIN_SIDE = 2;

interface TableSize {
  w: number;
  h: number;
  shape: TableShape;
}

function seatsAlong(length: number): number {
  return Math.max(0, Math.floor(length / SEAT.pitch + 1e-6));
}

/** Perímetro de una elipse de semiejes a y b (Ramanujan). */
function ellipsePerimeter(a: number, b: number): number {
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

/** Cuántas personas caben en una mesa de ese tamaño y forma. */
export function seatsThatFit({ w, h, shape }: TableSize): number {
  if (Math.min(w, h) < SEATED_MIN_SIDE) return 0;

  const bodyW = w - SEAT.inset * 2;
  const bodyH = h - SEAT.inset * 2;

  if (shape === 'ROUND') {
    return seatsAlong(ellipsePerimeter(bodyW / 2, bodyH / 2));
  }

  return seatsAlong(bodyW) * 2 + seatsAlong(bodyH) * 2;
}

/**
 * El tamaño más chico donde caben `capacity` personas: la redonda y la
 * cuadrada, parejas; la rectangular, más larga que ancha. Si no caben ni en
 * la más grande, la más grande. `horizontal` = lo largo de lado.
 */
export function footprintFor(
  capacity: number,
  shape: TableShape,
  horizontal = true,
): { w: number; h: number } {
  let best: { w: number; h: number } | null = null;

  for (let h = SEATED_MIN_SIDE; h <= MAX_TABLE_SIDE; h++) {
    for (let w = h; w <= MAX_TABLE_SIDE; w++) {
      const even = w === h;
      if (shape === 'RECT' ? even && w < MAX_TABLE_SIDE : !even) continue;
      if (seatsThatFit({ w, h, shape }) < capacity) continue;
      if (
        !best ||
        w * h < best.w * best.h ||
        (w * h === best.w * best.h && h < best.h)
      ) {
        best = { w, h };
      }
    }
  }

  const size = best ?? { w: MAX_TABLE_SIDE, h: MAX_TABLE_SIDE };
  return horizontal ? size : { w: size.h, h: size.w };
}
