import type {
  CellBox,
  FloorElement,
  FloorElementKind,
  FloorPlan,
  FloorPlanPayload,
  TablePlacement,
  TableShape,
} from './floor-plans.models';

/** El lienzo del negocio: el de las mesas sin zona. */
export const MAIN_PLAN_ID = 'main';

/** Los mismos límites que valida la API. */
export const PLAN_SIZE = { min: 4, max: 60 } as const;
export const TABLE_SIDE = { min: 1, max: 6 } as const;
export const ELEMENT_SIDE = { min: 1, max: 40 } as const;

export const SHAPE_LABELS: Record<TableShape, string> = {
  ROUND: 'Redonda',
  SQUARE: 'Cuadrada',
  RECT: 'Rectangular',
};

export const ELEMENT_LABELS: Record<FloorElementKind, string> = {
  WALL: 'Pared',
  DOOR: 'Puerta',
  WINDOW: 'Ventana',
  BAR: 'Barra',
  KITCHEN: 'Cocina',
  RESTROOM: 'Baños',
  PLANT: 'Planta',
  LABEL: 'Texto',
};

/**
 * Paredes y ventanas son líneas: van sobre la raya entre dos celdas, con un
 * lado en 0, y no le quitan lugar a lo que se pone junto a ellas.
 */
const LINE_KINDS: ReadonlySet<FloorElementKind> = new Set(['WALL', 'WINDOW']);

export function isLineKind(kind: FloorElementKind): boolean {
  return LINE_KINDS.has(kind);
}

/** Si la caja es una línea (un lado en 0). */
export function isLine(box: CellBox): boolean {
  return box.w === 0 || box.h === 0;
}

/** Tamaño con el que aparece un elemento nuevo. */
const ELEMENT_SIZES: Record<FloorElementKind, [number, number]> = {
  WALL: [6, 0],
  DOOR: [2, 1],
  WINDOW: [4, 0],
  BAR: [6, 1],
  KITCHEN: [4, 3],
  RESTROOM: [3, 2],
  PLANT: [1, 1],
  LABEL: [4, 1],
};

/** Lo que está elegido en el editor. */
export type PlanSelection = { kind: 'table'; id: string } | { kind: 'element'; index: number };

/** Dos rectángulos de celdas se enciman si comparten al menos una celda. */
export function boxesOverlap(a: CellBox, b: CellBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function fitsIn(box: CellBox, cols: number, rows: number): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.w <= cols && box.y + box.h <= rows;
}

/** Una línea con un poco de grosor, para saber si choca con otra línea. */
function thickened(box: CellBox): CellBox {
  const pad = 0.1;
  return {
    x: box.w === 0 ? box.x - pad : box.x,
    y: box.h === 0 ? box.y - pad : box.y,
    w: box.w || pad * 2,
    h: box.h || pad * 2,
  };
}

/**
 * Si dos cosas chocan al buscar lugar. Una línea sólo choca con lo que
 * atraviesa: una mesa puede quedar pegada a una pared, de cualquier lado.
 * Dos líneas chocan si se cruzan o van una sobre otra.
 */
function clashes(a: CellBox, b: CellBox): boolean {
  return isLine(a) && isLine(b) ? boxesOverlap(thickened(a), thickened(b)) : boxesOverlap(a, b);
}

/**
 * Pasa a línea una pared o ventana de antes, que ocupaba una celda de grueso:
 * queda sobre el borde si estaba pegada a él; si no, sobre su raya de arriba
 * (o de la izquierda). Lo demás queda igual.
 */
export function asLine(element: FloorElement, cols: number, rows: number): FloorElement {
  if (!isLineKind(element.kind) || isLine(element)) return element;

  if (element.w >= element.h) {
    const y = element.y + element.h >= rows && element.y > 0 ? rows : element.y;
    return { ...element, y, h: 0 };
  }

  const x = element.x + element.w >= cols && element.x > 0 ? cols : element.x;
  return { ...element, x, w: 0 };
}

/** El lienzo con sus paredes y ventanas como líneas. */
export function withLines(plan: FloorPlan): FloorPlan {
  return {
    ...plan,
    elements: plan.elements.map((element) => asLine(element, plan.cols, plan.rows)),
  };
}

/**
 * Sillas: cada persona necesita 0.8 cuadros (≈ 40 cm) del borde de la mesa,
 * y la tabla queda 0.3 cuadros adentro de su lugar (ahí van las sillas).
 */
export const SEAT = { pitch: 0.8, inset: 0.3 } as const;
/** Una mesa con sillas mide al menos 2 cuadros por lado (1 m con sus sillas). */
const SEATED_MIN_SIDE = 2;

type TableSize = Pick<TablePlacement, 'w' | 'h' | 'shape'>;

/** Cuántas sillas caben en un tramo de mesa sin amontonarse. */
function seatsAlong(length: number): number {
  return Math.max(0, Math.floor(length / SEAT.pitch + 1e-6));
}

/** Perímetro de una elipse de semiejes a y b (Ramanujan). */
export function ellipsePerimeter(a: number, b: number): number {
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

/**
 * Cuántas sillas caben en cada lado de una mesa: arriba, abajo, izquierda y
 * derecha; si es redonda, `around` alrededor.
 */
export function seatCapacity(
  { w, h, shape }: TableSize,
  inset: number = SEAT.inset,
): { top: number; bottom: number; left: number; right: number; around: number } {
  const none = { top: 0, bottom: 0, left: 0, right: 0, around: 0 };
  if (Math.min(w, h) < SEATED_MIN_SIDE) return none;

  const bodyW = w - inset * 2;
  const bodyH = h - inset * 2;

  if (shape === 'ROUND') {
    return { ...none, around: seatsAlong(ellipsePerimeter(bodyW / 2, bodyH / 2)) };
  }

  const across = seatsAlong(bodyW);
  const down = seatsAlong(bodyH);
  return { top: across, bottom: across, left: down, right: down, around: 0 };
}

/** Cuántas personas caben en una mesa de ese tamaño y forma. */
export function seatsThatFit(size: TableSize): number {
  const seats = seatCapacity(size);
  return seats.around + seats.top + seats.bottom + seats.left + seats.right;
}

/**
 * El tamaño más chico donde caben `capacity` personas sin amontonarse: la
 * redonda y la cuadrada, parejas; la rectangular, más larga que ancha. Si no
 * caben ni en la más grande, la más grande. `horizontal` = lo largo de lado.
 */
export function footprintFor(
  capacity: number | null,
  shape: TableShape,
  horizontal = true,
): Pick<TablePlacement, 'w' | 'h'> {
  const need = capacity ?? 0;
  let best: { w: number; h: number } | null = null;

  for (let h = SEATED_MIN_SIDE; h <= TABLE_SIDE.max; h++) {
    for (let w = h; w <= TABLE_SIDE.max; w++) {
      const even = w === h;
      if (shape === 'RECT' ? even && w < TABLE_SIDE.max : !even) continue;
      if (seatsThatFit({ w, h, shape }) < need) continue;
      // La de menos lugar; a igual lugar, la más angosta (una rectangular larga).
      if (!best || w * h < best.w * best.h || (w * h === best.w * best.h && h < best.h)) {
        best = { w, h };
      }
    }
  }

  const size = best ?? { w: TABLE_SIDE.max, h: TABLE_SIDE.max };
  return horizontal ? size : { w: size.h, h: size.w };
}

/**
 * Lo menos que puede medir un lado (con el otro como está) para que sigan
 * cabiendo todos. Sin personas, lo mínimo de siempre.
 */
export function minTableSide(
  placement: TableSize,
  capacity: number | null,
  side: 'w' | 'h',
): number {
  const need = capacity ?? 0;
  if (need <= 0) return TABLE_SIDE.min;

  for (let value = TABLE_SIDE.min; value < placement[side]; value++) {
    if (seatsThatFit({ ...placement, [side]: value }) >= need) return value;
  }
  return placement[side];
}

/** Forma y tamaño razonables para una mesa según cuántos caben. */
export function defaultFootprint(capacity: number | null): TableSize {
  const shape: TableShape =
    !capacity || capacity <= 2 ? 'ROUND' : capacity <= 4 ? 'SQUARE' : 'RECT';
  return { ...footprintFor(capacity, shape), shape };
}

/**
 * Las mesas colocadas con el tamaño de su cupo: las de `changed` (les
 * cambiaron las personas) toman el tamaño justo; las demás sólo crecen si
 * sus personas no caben. Quedan donde estaban, sin salirse del lienzo.
 * Devuelve el lienzo y los nombres de las que cambiaron.
 */
export function fitTablesToCapacity(
  plan: FloorPlan,
  changed: ReadonlySet<string> = new Set(),
): { plan: FloorPlan; resized: string[] } {
  const resized: string[] = [];

  const tables = plan.tables.map((table) => {
    const placement = table.placement;
    if (!placement || !table.capacity) return table;

    const size = footprintFor(table.capacity, placement.shape, placement.w >= placement.h);
    const fits = seatsThatFit(placement);
    const grow = fits < table.capacity && seatsThatFit({ ...placement, ...size }) > fits;
    const same = size.w === placement.w && size.h === placement.h;
    if (same || !(changed.has(table.id) || grow)) return table;

    resized.push(table.name);
    const box = { ...placement, ...size };
    return {
      ...table,
      placement: { ...box, ...moveTo(box, box.x, box.y, plan.cols, plan.rows) },
    };
  });

  return { plan: resized.length ? { ...plan, tables } : plan, resized };
}

function placedBoxes(plan: FloorPlan, exceptId?: string): CellBox[] {
  return plan.tables
    .filter((table) => table.placement && table.id !== exceptId)
    .map((table) => table.placement!);
}

/**
 * El primer hueco, de arriba abajo y de izquierda a derecha, donde cabe una
 * mesa de `w`×`h` dejando `gap` celdas libres alrededor de las demás y de
 * las paredes (para pasar). Null si no hay sitio.
 */
export function firstFreeSpot(
  plan: FloorPlan,
  w: number,
  h: number,
  gap = 0,
): { x: number; y: number } | null {
  // Ni encima de otra mesa ni de la cocina, la barra o lo que ya esté puesto.
  const taken = [...placedBoxes(plan), ...plan.elements].map((box) => ({
    x: box.x - gap,
    y: box.y - gap,
    w: box.w + gap * 2,
    h: box.h + gap * 2,
  }));

  // Con pasillo, también separada de las paredes.
  for (let y = gap; y + h <= plan.rows - gap; y++) {
    for (let x = gap; x + w <= plan.cols - gap; x++) {
      if (!taken.some((box) => clashes(box, { x, y, w, h }))) {
        return { x, y };
      }
    }
  }

  return null;
}

/**
 * Si dos cosas no pueden quedar así: nada se encima con nada (mesas, cocina,
 * baños, barra…). Una pared o ventana sólo estorba a lo que atraviesa: lo
 * demás puede ir pegado a ella. Entre líneas no se estorban: las paredes se
 * juntan en las esquinas y las ventanas van sobre ellas.
 */
export function blocks(a: CellBox, b: CellBox): boolean {
  return !(isLine(a) && isLine(b)) && boxesOverlap(a, b);
}

const tableKey = (id: string) => `t:${id}`;
const elementKey = (index: number) => `e:${index}`;

function selectionKey(selection: PlanSelection): string {
  return selection.kind === 'table' ? tableKey(selection.id) : elementKey(selection.index);
}

/** Todo lo que hay en el lienzo, mesas y elementos, con su caja. */
function planItems(plan: FloorPlan): { key: string; box: CellBox }[] {
  return [
    ...plan.tables
      .filter((table) => table.placement)
      .map((table) => ({ key: tableKey(table.id), box: table.placement! })),
    ...plan.elements.map((element, index) => ({ key: elementKey(index), box: element })),
  ];
}

/** Lo encimado con otra cosa o que se sale del lienzo: no se puede guardar. */
export function planConflicts(plan: FloorPlan): { tables: Set<string>; elements: Set<number> } {
  const items = planItems(plan);
  const bad = new Set<string>();

  items.forEach((item, i) => {
    if (!fitsIn(item.box, plan.cols, plan.rows)) bad.add(item.key);

    for (const other of items.slice(i + 1)) {
      if (blocks(item.box, other.box)) {
        bad.add(item.key);
        bad.add(other.key);
      }
    }
  });

  return {
    tables: new Set(plan.tables.filter((t) => bad.has(tableKey(t.id))).map((t) => t.id)),
    elements: new Set(plan.elements.map((_, i) => i).filter((i) => bad.has(elementKey(i)))),
  };
}

/** Con qué chocaría lo elegido si quedara en `box`. */
function clashesOf(plan: FloorPlan, selection: PlanSelection, box: CellBox): Set<string> {
  const own = selectionKey(selection);
  return new Set(
    planItems(plan)
      .filter((item) => item.key !== own && blocks(box, item.box))
      .map((item) => item.key),
  );
}

/**
 * Si lo elegido puede quedar en `box` sin encimarse con nada. Lo que ya venía
 * encimado (un plano de antes) se puede mover para separarlo, mientras no se
 * tape con nada más.
 */
export function canPlace(plan: FloorPlan, selection: PlanSelection, box: CellBox): boolean {
  const current = selectedBox(plan, selection);
  const before = current ? clashesOf(plan, selection, current) : new Set<string>();
  return [...clashesOf(plan, selection, box)].every((key) => before.has(key));
}

/**
 * Lleva lo elegido hacia (x, y) sin salirse del lienzo ni encimarse: si ahí
 * hay algo, se desliza por donde esté libre (sólo de lado o sólo de arriba
 * abajo); si tampoco, se queda donde estaba.
 */
export function moveSelected(
  plan: FloorPlan,
  selection: PlanSelection,
  x: number,
  y: number,
): FloorPlan {
  const box = selectedBox(plan, selection);
  if (!box) return plan;

  const target = moveTo(box, x, y, plan.cols, plan.rows);
  const next = [target, { x: target.x, y: box.y }, { x: box.x, y: target.y }].find(
    (spot) =>
      (spot.x !== box.x || spot.y !== box.y) && canPlace(plan, selection, { ...box, ...spot }),
  );

  return next ? updateSelected(plan, selection, () => next) : plan;
}

/**
 * Cambia lo elegido (girar, forma, tamaño) sólo si así no se encima con
 * nada. Null si no cabe.
 */
export function changeSelected(
  plan: FloorPlan,
  selection: PlanSelection,
  change: (box: TablePlacement | FloorElement) => Partial<TablePlacement & FloorElement>,
): FloorPlan | null {
  const next = updateSelected(plan, selection, change);
  const box = selectedBox(next, selection);
  return box && canPlace(plan, selection, box) ? next : null;
}

/**
 * Lo más que puede medir un lado de lo elegido sin encimarse con lo de junto
 * ni salirse del lienzo (nunca menos de lo que ya mide).
 */
export function maxSide(
  plan: FloorPlan,
  selection: PlanSelection,
  side: 'w' | 'h',
  limit: number,
): number {
  const box = selectedBox(plan, selection);
  if (!box) return limit;

  const room = side === 'w' ? plan.cols - box.x : plan.rows - box.y;
  let best = box[side];
  for (let value = best + 1; value <= Math.min(limit, room); value++) {
    if (!canPlace(plan, selection, { ...box, [side]: value })) break;
    best = value;
  }
  return best;
}

/** El hueco libre más cercano a `from` para algo de `w`×`h`; null si no hay. */
function nearestFreeSpot(
  plan: FloorPlan,
  w: number,
  h: number,
  from: { x: number; y: number },
): { x: number; y: number } | null {
  const items = planItems(plan).map((item) => item.box);
  let best: { x: number; y: number; distance: number } | null = null;

  for (let y = 0; y + h <= plan.rows; y++) {
    for (let x = 0; x + w <= plan.cols; x++) {
      const distance = Math.hypot(x - from.x, y - from.y);
      if (best && distance >= best.distance) continue;
      if (!items.some((box) => blocks(box, { x, y, w, h }))) best = { x, y, distance };
    }
  }

  return best && { x: best.x, y: best.y };
}

/** La caja de lo elegido, o null si ya no existe. */
export function selectedBox(plan: FloorPlan, selection: PlanSelection | null): CellBox | null {
  if (!selection) return null;
  if (selection.kind === 'table') {
    return plan.tables.find((table) => table.id === selection.id)?.placement ?? null;
  }
  return plan.elements[selection.index] ?? null;
}

/** Cambia la caja de lo elegido (mover, cambiar tamaño, girar) sin tocar lo demás. */
export function updateSelected(
  plan: FloorPlan,
  selection: PlanSelection,
  change: (box: TablePlacement | FloorElement) => Partial<TablePlacement & FloorElement>,
): FloorPlan {
  if (selection.kind === 'table') {
    return {
      ...plan,
      tables: plan.tables.map((table) =>
        table.id === selection.id && table.placement
          ? { ...table, placement: { ...table.placement, ...change(table.placement) } }
          : table,
      ),
    };
  }

  return {
    ...plan,
    elements: plan.elements.map((element, index) =>
      index === selection.index ? { ...element, ...change(element) } : element,
    ),
  };
}

/** Lleva la caja a (x, y) sin que se salga del lienzo. */
export function moveTo(box: CellBox, x: number, y: number, cols: number, rows: number) {
  return {
    x: Math.max(0, Math.min(cols - box.w, x)),
    y: Math.max(0, Math.min(rows - box.h, y)),
  };
}

/** Gira 90°: lo que ocupa se intercambia y el giro avanza un cuarto (una línea queda parada). */
export function rotated(box: CellBox & { rotation: number }) {
  return { w: box.h, h: box.w, rotation: (box.rotation + 90) % 360 };
}

/** Pone la mesa en el primer hueco con un tamaño según su capacidad. */
export function placeTable(plan: FloorPlan, tableId: string): FloorPlan {
  const table = plan.tables.find((item) => item.id === tableId);

  if (!table || table.placement) return plan;

  const footprint = defaultFootprint(table.capacity);
  // Con un pasillo de una celda si cabe; si no, pegada; si tampoco, en la esquina.
  const spot = firstFreeSpot(plan, footprint.w, footprint.h, 1) ??
    firstFreeSpot(plan, footprint.w, footprint.h) ?? { x: 0, y: 0 };

  return {
    ...plan,
    tables: plan.tables.map((item) =>
      item.id === tableId ? { ...item, placement: { ...spot, ...footprint, rotation: 0 } } : item,
    ),
  };
}

export function unplaceTable(plan: FloorPlan, tableId: string): FloorPlan {
  return {
    ...plan,
    tables: plan.tables.map((item) => (item.id === tableId ? { ...item, placement: null } : item)),
  };
}

/** Aparece en el primer hueco libre; si el plano está lleno, en la esquina. */
export function addElement(plan: FloorPlan, kind: FloorElementKind): FloorPlan {
  const [width, height] = ELEMENT_SIZES[kind];
  const w = Math.min(width, plan.cols);
  const h = Math.min(height, plan.rows);
  const spot = firstFreeSpot(plan, w, h) ?? { x: 0, y: 0 };

  return {
    ...plan,
    elements: [
      ...plan.elements,
      { kind, label: kind === 'LABEL' ? 'Texto' : null, ...spot, w, h, rotation: 0 },
    ],
  };
}

export function removeElement(plan: FloorPlan, index: number): FloorPlan {
  return { ...plan, elements: plan.elements.filter((_, i) => i !== index) };
}

/**
 * Copia un elemento en el hueco libre más cercano (una mesa no se duplica).
 * Una pared o ventana, una celda abajo a la derecha: entre líneas no estorban.
 */
export function duplicateElement(plan: FloorPlan, index: number): FloorPlan {
  const source = plan.elements[index];

  if (!source) return plan;

  const spot = isLine(source) ? null : nearestFreeSpot(plan, source.w, source.h, source);
  const copy: FloorElement = {
    kind: source.kind,
    label: source.label,
    w: source.w,
    h: source.h,
    rotation: source.rotation,
    x: spot?.x ?? Math.min(source.x + 1, plan.cols - source.w),
    y: spot?.y ?? Math.min(source.y + 1, plan.rows - source.h),
  };

  return { ...plan, elements: [...plan.elements, copy] };
}

export function toPayload(plan: FloorPlan): FloorPlanPayload {
  return {
    cols: plan.cols,
    rows: plan.rows,
    tables: plan.tables
      .filter((table) => table.placement)
      .map((table) => ({ id: table.id, ...table.placement! })),
    elements: plan.elements.map(({ kind, label, x, y, w, h, rotation }) => ({
      kind,
      label: label?.trim() || null,
      x,
      y,
      w,
      h,
      rotation,
    })),
  };
}

/** Si dos versiones del lienzo guardarían lo mismo. */
export function samePlan(a: FloorPlan, b: FloorPlan): boolean {
  return JSON.stringify(toPayload(a)) === JSON.stringify(toPayload(b));
}

/**
 * El lienzo que llegó del servidor con lo que el dueño ya movió encima: las
 * mesas toman nombre y capacidad nuevos, las que ya no son de este lienzo
 * se van y las nuevas llegan sin colocar. Tamaño y elementos, los del dueño.
 */
export function rebaseDraft(draft: FloorPlan, server: FloorPlan): FloorPlan {
  const moved = new Map(draft.tables.map((table) => [table.id, table.placement]));

  return {
    ...server,
    cols: draft.cols,
    rows: draft.rows,
    elements: draft.elements,
    tables: server.tables.map((table) =>
      moved.has(table.id) ? { ...table, placement: moved.get(table.id) ?? null } : table,
    ),
  };
}

/** Cómo se llama el lienzo en las pestañas. */
export function planLabel(plan: Pick<FloorPlan, 'name'>, onlyPlan = false): string {
  return plan.name ?? (onlyPlan ? 'Tu salón' : 'Salón principal');
}

/** Coloca todas las mesas pendientes, una tras otra, dejando pasillo. */
export function placeAllTables(plan: FloorPlan): FloorPlan {
  return plan.tables
    .filter((table) => !table.placement)
    .reduce((current, table) => placeTable(current, table.id), plan);
}

/** Lo que mide el salón en metros (una celda ≈ 50 cm), para el texto de ayuda. */
export function planMeters(plan: Pick<FloorPlan, 'cols' | 'rows'>): string {
  const meters = (cells: number) => (cells / 2).toLocaleString('es-MX');
  return `${meters(plan.cols)} × ${meters(plan.rows)} m`;
}
