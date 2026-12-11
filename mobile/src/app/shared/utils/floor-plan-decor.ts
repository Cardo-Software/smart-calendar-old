import type { CellBox, FloorElementKind } from '../../api/floor-plans.types';
import type { PlaceSetting } from './floor-plan-geometry';

/**
 * Dibujos para que cada cosa del plano se vea como es, vista desde arriba:
 * la puerta con sus hojas y el arco por donde abre, la cocina con estufa y
 * tarja, el baño con su WC, la mesa puesta con platos y cubiertos. Son los
 * mismos de la web, en celdas (una celda ≈ 50 cm). Cada trazo dice de qué
 * material es (`part`): el lienzo le pone el color.
 */

/** Textura que va encima del color de fondo de un elemento. */
export type PlanTexture = 'hatch' | 'grain-light' | 'tiles' | 'small-tiles';

export const ELEMENT_TEXTURE: Partial<Record<FloorElementKind, PlanTexture>> = {
  WALL: 'hatch',
  BAR: 'grain-light',
  KITCHEN: 'tiles',
  RESTROOM: 'small-tiles',
};

/** Lo que tiene volumen y proyecta sombra en el piso. */
export const ELEMENT_SHADOW: ReadonlySet<FloorElementKind> = new Set([
  'WALL',
  'BAR',
]);

/** Los materiales de los dibujos; cada uno es un modificador en el SCSS. */
export type DecorMaterial =
  | 'stone'
  | 'door-arc'
  | 'door-leaf'
  | 'glass-frame'
  | 'mullion'
  | 'glass-shine'
  | 'bar-lip'
  | 'bar-rail'
  | 'glassware'
  | 'glass-dot'
  | 'steel'
  | 'stove'
  | 'burner'
  | 'burner-cap'
  | 'basin'
  | 'drain'
  | 'faucet'
  | 'porcelain'
  | 'water'
  | 'pot'
  | 'soil'
  | 'leaf'
  | 'leaf-dark'
  | 'vein';

/** Un trazo del dibujo: su `d`, su material y si echa sombra. */
export interface DecorPart {
  d: string;
  part: DecorMaterial;
  shadow?: boolean;
}

export interface ElementDecor {
  /** Lleva el dibujo (hecho a lo largo) a su lugar y orientación. */
  frame: string;
  parts: DecorPart[];
}

/** Menos decimales en los `d`: el SVG queda corto y legible. */
const n = (value: number): number => Math.round(value * 1000) / 1000;

export function rectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r = 0,
): string {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!radius) return `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
  const a = `a${n(radius)} ${n(radius)} 0 0 1`;
  return (
    `M${n(x + radius)} ${n(y)}h${n(w - 2 * radius)}${a} ${n(radius)} ${n(radius)}` +
    `v${n(h - 2 * radius)}${a} ${n(-radius)} ${n(radius)}h${n(-(w - 2 * radius))}` +
    `${a} ${n(-radius)} ${n(-radius)}v${n(-(h - 2 * radius))}${a} ${n(radius)} ${n(-radius)}Z`
  );
}

export function ellipsePath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  degrees = 0,
): string {
  const turn = (degrees * Math.PI) / 180;
  const dx = rx * Math.cos(turn);
  const dy = rx * Math.sin(turn);
  const arc = `A${n(rx)} ${n(ry)} ${n(degrees)} 1 0`;
  return `M${n(cx - dx)} ${n(cy - dy)}${arc} ${n(cx + dx)} ${n(cy + dy)}${arc} ${n(cx - dx)} ${n(cy - dy)}Z`;
}

export const circlePath = (cx: number, cy: number, r: number): string =>
  ellipsePath(cx, cy, r, r);

const line = (x1: number, y1: number, x2: number, y2: number): string =>
  `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;

/** Puerta doble: el umbral de piedra, dos hojas de madera y el arco por donde abren. */
function door(long: number, deep: number): DecorPart[] {
  const sill = Math.min(0.16, deep * 0.2);
  const base = deep - sill;
  const r = Math.min(long / 2, base) - 0.06;
  const leaf = 0.08;
  const left = 0.06;
  const right = long - 0.06;

  return [
    { part: 'stone', d: rectPath(0.02, base, long - 0.04, sill - 0.02, 0.02) },
    {
      part: 'door-arc',
      d:
        `M${n(left)} ${n(base - r)}A${n(r)} ${n(r)} 0 0 1 ${n(left + r)} ${n(base)}` +
        `M${n(right)} ${n(base - r)}A${n(r)} ${n(r)} 0 0 0 ${n(right - r)} ${n(base)}`,
    },
    {
      part: 'door-leaf',
      shadow: true,
      d: rectPath(left, base - r, leaf, r, 0.02),
    },
    {
      part: 'door-leaf',
      shadow: true,
      d: rectPath(right - leaf, base - r, leaf, r, 0.02),
    },
  ];
}

/**
 * Ventana en el grueso del muro: los dos marcos de aluminio, un parteluz por
 * metro y un reflejo en cada hoja de vidrio.
 */
function windowGlass(long: number, deep: number): DecorPart[] {
  const pad = deep * 0.2;
  const parts: DecorPart[] = [
    {
      part: 'glass-frame',
      d: line(0, pad, long, pad) + line(0, deep - pad, long, deep - pad),
    },
  ];
  let mullions =
    line(0.03, 0, 0.03, deep) + line(long - 0.03, 0, long - 0.03, deep);
  let shine = '';
  for (let start = 0; start < long - 0.3; start += 2) {
    if (start > 0) mullions += line(start, 0, start, deep);
    const end = Math.min(start + 2, long);
    if (end - start < 0.8) continue;
    shine += line(
      start + 0.3,
      deep / 2,
      start + Math.min(1, end - start - 0.3),
      deep / 2,
    );
  }
  parts.push({ part: 'mullion', d: mullions });
  if (shine) parts.push({ part: 'glass-shine', d: shine });
  return parts;
}

/** Barra: la orilla de la cubierta, el reposapiés y vasos servidos. */
function barTop(long: number, deep: number): DecorPart[] {
  const lip = Math.min(deep * 0.22, 0.24);
  const parts: DecorPart[] = [
    { part: 'bar-lip', d: line(0.12, lip, long - 0.12, lip) },
    {
      part: 'bar-rail',
      d: rectPath(0.08, deep - 0.17, long - 0.16, 0.09, 0.04),
    },
  ];
  // Vasos servidos, lejos del centro, donde va el nombre.
  let glasses = '';
  let shine = '';
  const r = Math.min(0.09, deep * 0.11);
  for (let at = 0.7; at < long - 0.4; at += 1.3) {
    if (Math.abs(at - long / 2) < 1.2) continue;
    glasses += circlePath(at, deep * 0.5, r);
    shine += circlePath(at - r * 0.35, deep * 0.5 - r * 0.35, r * 0.3);
  }
  if (glasses) {
    parts.push(
      { part: 'glassware', shadow: true, d: glasses },
      { part: 'glass-dot', d: shine },
    );
  }
  return parts;
}

/**
 * Cocina a escala: barra de acero de 60 cm (1.2 celdas), estufa de vidrio
 * negro con cuatro quemadores y tarja con su llave.
 */
function kitchen(long: number, deep: number): DecorPart[] {
  if (long < 3 || deep < 2) return [];

  const depth = Math.min(1.2, deep * 0.45);
  const stove = depth - 0.2;
  const sinkW = Math.min(1.6, long * 0.3);
  const sinkX = long - 0.3 - sinkW;
  const sinkH = depth - 0.34;
  let rings = '';
  let caps = '';
  for (const fx of [0.27, 0.73]) {
    for (const fy of [0.27, 0.73]) {
      const cx = 0.3 + stove * fx;
      const cy = 0.18 + stove * fy;
      rings +=
        circlePath(cx, cy, stove * 0.17) + circlePath(cx, cy, stove * 0.11);
      caps += circlePath(cx, cy, stove * 0.05);
    }
  }

  return [
    {
      part: 'steel',
      shadow: true,
      d: rectPath(0.08, 0.08, long - 0.16, depth, 0.04),
    },
    { part: 'stove', d: rectPath(0.3, 0.18, stove, stove, 0.05) },
    { part: 'burner', d: rings },
    { part: 'burner-cap', d: caps },
    { part: 'basin', d: rectPath(sinkX, 0.26, sinkW, sinkH, 0.1) },
    { part: 'drain', d: circlePath(sinkX + sinkW / 2, 0.26 + sinkH / 2, 0.05) },
    {
      part: 'faucet',
      d: rectPath(sinkX + sinkW / 2 - 0.04, 0.1, 0.08, 0.2, 0.03),
    },
  ];
}

/** Baño a escala: WC (tanque y taza con agua) y lavabo con su llave. */
function restroom(long: number, deep: number): DecorPart[] {
  if (long < 2 || deep < 1.5) return [];

  const k = Math.min(1, deep / 2.4);
  const tankY = 0.1;
  const tankH = 0.3 * k;
  const bowlRy = 0.42 * k;
  const bowlCx = 0.3 + 0.4 * k;
  const bowlCy = tankY + tankH + bowlRy - 0.02;
  const sinkRx = 0.45 * k;
  const sinkCx = long - 0.3 - sinkRx;
  const sinkCy = 0.14 + 0.36 * k;

  return [
    {
      part: 'porcelain',
      shadow: true,
      d: rectPath(0.3, tankY, 0.8 * k, tankH, 0.05),
    },
    {
      part: 'porcelain',
      shadow: true,
      d: ellipsePath(bowlCx, bowlCy, 0.32 * k, bowlRy),
    },
    {
      part: 'water',
      d: ellipsePath(bowlCx, bowlCy + 0.04 * k, 0.19 * k, 0.26 * k),
    },
    {
      part: 'porcelain',
      shadow: true,
      d: ellipsePath(sinkCx, sinkCy, sinkRx, 0.34 * k),
    },
    {
      part: 'basin',
      d: ellipsePath(sinkCx, sinkCy + 0.03, sinkRx * 0.68, 0.21 * k),
    },
    { part: 'drain', d: circlePath(sinkCx, sinkCy + 0.03, 0.04) },
    {
      part: 'faucet',
      d: rectPath(sinkCx - 0.035, 0.08, 0.07, 0.16 * k, 0.03),
    },
  ];
}

/** Planta vista desde arriba: maceta de barro, tierra y dos capas de hojas. */
function plant(long: number, deep: number): DecorPart[] {
  const size = Math.min(long, deep);
  const cx = long / 2;
  const cy = deep / 2;
  let outer = '';
  let inner = '';
  let veins = '';

  for (let i = 0; i < 8; i++) {
    const degrees = i * 45 - 90;
    const turn = (degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    outer += ellipsePath(
      cx + size * 0.23 * cos,
      cy + size * 0.23 * sin,
      size * 0.22,
      size * 0.085,
      degrees,
    );
    veins += line(
      cx + size * 0.06 * cos,
      cy + size * 0.06 * sin,
      cx + size * 0.42 * cos,
      cy + size * 0.42 * sin,
    );
  }
  for (let i = 0; i < 6; i++) {
    const degrees = i * 60 - 60;
    const turn = (degrees * Math.PI) / 180;
    inner += ellipsePath(
      cx + size * 0.13 * Math.cos(turn),
      cy + size * 0.13 * Math.sin(turn),
      size * 0.14,
      size * 0.065,
      degrees,
    );
  }

  return [
    { part: 'pot', shadow: true, d: circlePath(cx, cy, size * 0.38) },
    { part: 'soil', d: circlePath(cx, cy, size * 0.31) },
    { part: 'leaf-dark', d: outer },
    { part: 'vein', d: veins },
    { part: 'leaf', d: inner },
    { part: 'leaf', d: circlePath(cx, cy, size * 0.05) },
  ];
}

const DRAWINGS: Partial<
  Record<FloorElementKind, (long: number, deep: number) => DecorPart[]>
> = {
  DOOR: door,
  WINDOW: windowGlass,
  BAR: barTop,
  KITCHEN: kitchen,
  RESTROOM: restroom,
  PLANT: plant,
};

/**
 * El dibujo de un elemento. Se hace siempre a lo largo (`long` × `deep`) y
 * `frame` lo gira si el elemento está parado.
 */
export function elementDecor(
  kind: FloorElementKind,
  box: CellBox,
): ElementDecor {
  const standing = box.h > box.w;
  const long = standing ? box.h : box.w;
  const deep = standing ? box.w : box.h;
  const frame = standing
    ? `translate(${n(box.x + box.w)} ${n(box.y)}) rotate(90)`
    : `translate(${n(box.x)} ${n(box.y)})`;

  return { frame, parts: DRAWINGS[kind]?.(long, deep) ?? [] };
}

/** La mesa puesta: un trazo por material para todos los lugares juntos. */
export interface TableSettings {
  plates: string;
  rims: string;
  cutlery: string;
  glasses: string;
}

/** Plato con su orilla, tenedor y cuchillo a los lados y el vaso arriba a la derecha. */
export function tableSettings(places: readonly PlaceSetting[]): TableSettings {
  const settings: TableSettings = {
    plates: '',
    rims: '',
    cutlery: '',
    glasses: '',
  };

  for (const { x, y, dx, dy } of places) {
    // De lado: perpendicular a donde mira.
    const px = -dy;
    const py = dx;
    settings.plates += circlePath(x, y, 0.15);
    settings.rims += circlePath(x, y, 0.1);
    for (const side of [-0.21, 0.21]) {
      const sx = x + px * side;
      const sy = y + py * side;
      settings.cutlery += line(
        sx - dx * 0.12,
        sy - dy * 0.12,
        sx + dx * 0.12,
        sy + dy * 0.12,
      );
    }
    settings.glasses += circlePath(
      x + px * 0.21 + dx * 0.25,
      y + py * 0.21 + dy * 0.25,
      0.055,
    );
  }

  return settings;
}
