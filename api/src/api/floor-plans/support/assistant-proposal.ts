import type { BetaTool } from '@anthropic-ai/sdk/resources/beta/messages/messages';

import {
  FLOOR_ELEMENT_KINDS,
  TABLE_SHAPES,
  type FloorElementKind,
  type TableShape,
} from '../../../domain/smart_calendar/entities';
import type {
  AssistantProposalView,
  AssistantTableView,
} from '../dto/floor-plan-assistant.view';
import {
  LINE_ELEMENT_KINDS,
  MAX_ELEMENT_SIDE,
  MAX_PLAN_ITEMS,
  MAX_PLAN_SIZE,
  MIN_PLAN_SIZE,
} from './floor-plan-limits';
import { boxesOverlap } from './floor-plan-rules';
import { footprintFor } from './table-footprint';

export const PROPOSE_TOOL_NAME = 'propose_floor_plan';

/** Lo más que puede tener una mesa nueva propuesta por el asistente. */
const MAX_NEW_TABLE_CAPACITY = 30;

/** Una mesa del lienzo, con la referencia corta que ve el modelo. */
export interface AssistantTableRef {
  ref: string;
  id: string;
  name: string;
  capacity: number | null;
}

/** Lo que el asistente necesita saber del lienzo para proponer y validar. */
export interface AssistantCanvas {
  tables: AssistantTableRef[];
  /** Nombres de las mesas de otros planos: una mesa nueva no puede repetirlos. */
  otherTableNames: string[];
}

type Orientation = 'horizontal' | 'vertical';

/** Dónde va una mesa según el modelo: el tamaño sale de su cupo. */
interface TableSpot {
  shape: TableShape;
  orientation: Orientation;
  x: number;
  y: number;
}

/** Una propuesta anterior tal como la devuelve el editor (`tableId` puede faltar). */
export interface PreviousProposal {
  cols: number;
  rows: number;
  tables: (Omit<AssistantTableView, 'tableId'> & { tableId?: string | null })[];
  elements: {
    kind: FloorElementKind;
    label?: string | null;
    x: number;
    y: number;
    w: number;
    h: number;
  }[];
}

/** La entrada de la herramienta, tal como la escribe el modelo. */
export interface ProposalInput {
  message: string;
  cols: number;
  rows: number;
  existing_tables: (TableSpot & { ref: string })[];
  new_tables: (TableSpot & { name: string; capacity: number })[];
  elements: {
    kind: FloorElementKind;
    label: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }[];
}

const integer = (description: string) => ({ type: 'integer', description });

const placement = {
  shape: {
    type: 'string',
    enum: [...TABLE_SHAPES],
    description: 'ROUND, SQUARE o RECT.',
  },
  orientation: {
    type: 'string',
    enum: ['horizontal', 'vertical'],
    description:
      'Sólo cambia algo en RECT: horizontal = lo largo de izquierda a derecha.',
  },
  x: integer('Columna de la esquina superior izquierda (0 = borde izquierdo).'),
  y: integer('Fila de la esquina superior izquierda (0 = borde de arriba).'),
};

/**
 * La única herramienta del asistente: entregar un plano completo del lienzo
 * abierto. Estricta, así los campos siempre llegan con su tipo; los rangos y
 * los choques los revisa `resolveProposal`.
 */
export const PROPOSE_FLOOR_PLAN_TOOL: BetaTool = {
  name: PROPOSE_TOOL_NAME,
  description:
    'Muestra al dueño un plano completo del lienzo abierto en el editor. ' +
    'Reemplaza todo lo que hay: las mesas existentes que no incluyas quedan ' +
    'sin colocar y los elementos se sustituyen por los que mandes. No guarda ' +
    'nada: el dueño lo revisa y decide si lo guarda. Úsala cuando tengas ' +
    'información suficiente para un plano razonable, y otra vez con el plano ' +
    'completo cada vez que el dueño pida un cambio.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'message',
      'cols',
      'rows',
      'existing_tables',
      'new_tables',
      'elements',
    ],
    properties: {
      message: {
        type: 'string',
        description:
          'Lo que le dices al dueño junto con el plano, en español y breve: ' +
          'qué acomodaste, qué supusiste y qué puede pedir que cambie.',
      },
      cols: integer('Ancho del lienzo en celdas (4 a 60; 1 celda = 50 cm).'),
      rows: integer('Alto del lienzo en celdas (4 a 60).'),
      existing_tables: {
        type: 'array',
        description: 'Mesas que ya existen, por su ref (T1, T2...).',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['ref', 'shape', 'orientation', 'x', 'y'],
          properties: {
            ref: { type: 'string', description: 'La ref de la mesa (T1...).' },
            ...placement,
          },
        },
      },
      new_tables: {
        type: 'array',
        description:
          'Mesas que hay que crear porque el dueño las describió y no existen.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'capacity', 'shape', 'orientation', 'x', 'y'],
          properties: {
            name: {
              type: 'string',
              description: 'Nombre único, p. ej. "Mesa 7" o "Barra 2".',
            },
            capacity: integer('Personas que caben (1 a 30).'),
            ...placement,
          },
        },
      },
      elements: {
        type: 'array',
        description: 'Lo fijo del local: paredes, puertas, barra, cocina...',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['kind', 'label', 'x', 'y', 'w', 'h'],
          properties: {
            kind: { type: 'string', enum: [...FLOOR_ELEMENT_KINDS] },
            label: {
              type: 'string',
              description:
                'Texto de un LABEL (obligatorio, máx. 40). En lo demás, nombre ' +
                'opcional ("Barra de café") o cadena vacía.',
            },
            x: integer('Columna de la esquina superior izquierda.'),
            y: integer('Fila de la esquina superior izquierda.'),
            w: integer('Ancho en celdas; 0 en una pared o ventana vertical.'),
            h: integer('Alto en celdas; 0 en una pared o ventana horizontal.'),
          },
        },
      },
    },
  },
};

export interface ResolvedProposal {
  /** Null si ni siquiera el tamaño del lienzo sirve. */
  proposal: AssistantProposalView | null;
  /** Problemas, en palabras que el modelo pueda corregir. */
  errors: string[];
}

const isInt = (value: unknown): value is number => Number.isInteger(value);

/** Rotación con la que dibuja el editor: parada si es más alta que ancha. */
const rotationOf = (w: number, h: number) => (h > w ? 90 : 0);

/**
 * Convierte lo que propuso el modelo en mesas y elementos del editor y junta
 * todo lo que está mal: mesas fuera del lienzo o encimadas, una mesa sobre la
 * barra o atravesada por una pared, refs que no existen, nombres repetidos.
 * Las medidas de cada mesa salen de su cupo, igual que en el editor.
 */
export function resolveProposal(
  input: ProposalInput,
  canvas: AssistantCanvas,
): ResolvedProposal {
  const errors: string[] = [];
  const { cols, rows } = input;

  if (
    !isInt(cols) ||
    !isInt(rows) ||
    cols < MIN_PLAN_SIZE ||
    rows < MIN_PLAN_SIZE ||
    cols > MAX_PLAN_SIZE ||
    rows > MAX_PLAN_SIZE
  ) {
    return {
      proposal: null,
      errors: [
        `El lienzo debe medir entre ${MIN_PLAN_SIZE} y ${MAX_PLAN_SIZE} celdas por lado (mandaste ${cols}×${rows}).`,
      ],
    };
  }

  const byRef = new Map(canvas.tables.map((table) => [table.ref, table]));
  const takenNames = new Set(
    [
      ...canvas.tables.map((table) => table.name),
      ...canvas.otherTableNames,
    ].map((name) => name.trim().toLowerCase()),
  );
  const usedRefs = new Set<string>();
  const tables: AssistantTableView[] = [];

  const place = (
    label: string,
    base: { tableId: string | null; name: string; capacity: number },
    spot: TableSpot,
  ) => {
    if (!isInt(spot.x) || !isInt(spot.y) || spot.x < 0 || spot.y < 0) {
      errors.push(`${label}: x e y deben ser enteros de 0 en adelante.`);
      return;
    }

    const size = footprintFor(
      base.capacity,
      spot.shape,
      spot.orientation !== 'vertical',
    );
    tables.push({
      ...base,
      x: spot.x,
      y: spot.y,
      ...size,
      rotation: spot.shape === 'RECT' ? rotationOf(size.w, size.h) : 0,
      shape: spot.shape,
    });
  };

  for (const spot of input.existing_tables) {
    const table = byRef.get(spot.ref);

    if (!table) {
      errors.push(`No existe una mesa con ref ${spot.ref} en este plano.`);
      continue;
    }
    if (usedRefs.has(spot.ref)) {
      errors.push(`La mesa ${spot.ref} aparece dos veces.`);
      continue;
    }
    usedRefs.add(spot.ref);
    place(
      `${table.name} (${table.ref})`,
      { tableId: table.id, name: table.name, capacity: table.capacity ?? 0 },
      spot,
    );
  }

  for (const spot of input.new_tables) {
    const name = spot.name.trim();
    const key = name.toLowerCase();

    if (name.length < 2 || name.length > 60) {
      errors.push(
        `La mesa nueva "${name}" necesita un nombre de 2 a 60 letras.`,
      );
      continue;
    }
    if (takenNames.has(key)) {
      errors.push(
        `Ya hay una mesa llamada "${name}": si es de este plano usa su ref; si no, ponle otro nombre.`,
      );
      continue;
    }
    if (
      !isInt(spot.capacity) ||
      spot.capacity < 1 ||
      spot.capacity > MAX_NEW_TABLE_CAPACITY
    ) {
      errors.push(
        `La mesa nueva "${name}" debe ser para 1 a ${MAX_NEW_TABLE_CAPACITY} personas.`,
      );
      continue;
    }
    takenNames.add(key);
    place(
      `La mesa nueva "${name}"`,
      { tableId: null, name, capacity: spot.capacity },
      spot,
    );
  }

  const elements: AssistantProposalView['elements'] = [];

  input.elements.forEach((element, index) => {
    const label = element.label.trim();
    const what = `El elemento ${index + 1} (${element.kind}${label ? ` "${label}"` : ''})`;
    const { x, y, w, h } = element;
    const line = LINE_ELEMENT_KINDS.includes(element.kind);

    if (![x, y, w, h].every((value) => isInt(value) && value >= 0)) {
      errors.push(`${what}: x, y, w y h deben ser enteros de 0 en adelante.`);
      return;
    }
    if (w > MAX_ELEMENT_SIDE || h > MAX_ELEMENT_SIDE) {
      errors.push(
        `${what} mide más de ${MAX_ELEMENT_SIDE} celdas por lado: pártelo en dos.`,
      );
      return;
    }
    if (line && w > 0 === h > 0) {
      errors.push(
        `${what}: las paredes y ventanas son líneas; w o h (sólo uno) debe ser 0.`,
      );
      return;
    }
    if (!line && (w === 0 || h === 0)) {
      errors.push(`${what}: w y h deben ser al menos 1.`);
      return;
    }
    if (x + w > cols || y + h > rows) {
      errors.push(`${what} se sale del lienzo de ${cols}×${rows}.`);
      return;
    }
    if (element.kind === 'LABEL' && !label) {
      errors.push(`${what}: un LABEL necesita texto.`);
      return;
    }
    if (label.length > 40) {
      errors.push(`${what}: el texto pasa de 40 letras.`);
      return;
    }

    elements.push({
      kind: element.kind,
      label: label || null,
      x,
      y,
      w,
      h,
      rotation: rotationOf(w, h),
    });
  });

  for (const table of tables) {
    if (table.x + table.w > cols || table.y + table.h > rows) {
      errors.push(
        `${table.name} (${table.w}×${table.h} en x=${table.x}, y=${table.y}) se sale del lienzo de ${cols}×${rows}.`,
      );
    }
  }

  tables.forEach((table, i) => {
    for (const other of tables.slice(i + 1)) {
      if (boxesOverlap(table, other)) {
        errors.push(
          `${table.name} (${table.w}×${table.h} en x=${table.x}, y=${table.y}) se encima con ${other.name} (${other.w}×${other.h} en x=${other.x}, y=${other.y}).`,
        );
      }
    }

    // Un texto puede ir encima; lo demás no (una pared, sólo si la atraviesa).
    for (const element of elements) {
      if (element.kind !== 'LABEL' && boxesOverlap(table, element)) {
        errors.push(
          `${table.name} (${table.w}×${table.h} en x=${table.x}, y=${table.y}) choca con ${element.kind} (x=${element.x}, y=${element.y}, w=${element.w}, h=${element.h}).`,
        );
      }
    }
  });

  if (tables.length > MAX_PLAN_ITEMS || elements.length > MAX_PLAN_ITEMS) {
    errors.push(
      `Un plano admite hasta ${MAX_PLAN_ITEMS} mesas y ${MAX_PLAN_ITEMS} elementos.`,
    );
  }

  return { proposal: { cols, rows, tables, elements }, errors };
}

/**
 * Una propuesta anterior (la que guarda el editor en la conversación) vuelta
 * a escribir como la entrada de la herramienta, para que el modelo vea lo que
 * propuso. Las mesas nuevas que ya se crearon se reconocen por su nombre.
 */
export function toProposalInput(
  proposal: PreviousProposal,
  message: string,
  canvas: AssistantCanvas,
): ProposalInput {
  const byId = new Map(canvas.tables.map((table) => [table.id, table]));
  const byName = new Map(
    canvas.tables.map((table) => [table.name.trim().toLowerCase(), table]),
  );
  const existing: ProposalInput['existing_tables'] = [];
  const created: ProposalInput['new_tables'] = [];

  for (const table of proposal.tables) {
    const spot: TableSpot = {
      shape: table.shape,
      orientation: table.h > table.w ? 'vertical' : 'horizontal',
      x: table.x,
      y: table.y,
    };
    const known =
      (table.tableId && byId.get(table.tableId)) ||
      byName.get(table.name.trim().toLowerCase());

    if (known) existing.push({ ref: known.ref, ...spot });
    else created.push({ name: table.name, capacity: table.capacity, ...spot });
  }

  return {
    message,
    cols: proposal.cols,
    rows: proposal.rows,
    existing_tables: existing,
    new_tables: created,
    elements: proposal.elements.map(({ kind, label, x, y, w, h }) => ({
      kind,
      label: label ?? '',
      x,
      y,
      w,
      h,
    })),
  };
}
