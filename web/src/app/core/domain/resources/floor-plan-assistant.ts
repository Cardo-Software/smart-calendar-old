import type {
  FloorElement,
  FloorPlan,
  FloorPlanPayload,
  FloorPlanTable,
  TableShape,
} from './floor-plans.models';

/** Una mesa del plano que propone el asistente. */
export interface AssistantTable {
  /** Null = mesa nueva: se da de alta al aplicar la propuesta. */
  tableId: string | null;
  name: string;
  capacity: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  shape: TableShape;
}

/** El plano completo que propone el asistente para el lienzo abierto. */
export interface AssistantProposal {
  cols: number;
  rows: number;
  tables: AssistantTable[];
  elements: Omit<FloorElement, 'id'>[];
}

/** POST /floor-plans/:planId/assistant */
export interface AssistantReply {
  reply: string;
  proposal: AssistantProposal | null;
  /** Lo que quedó mal en la propuesta: se ve en rojo en el plano. */
  issues: string[];
}

/** Un mensaje de la conversación tal como la guarda el editor. */
export interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
  proposal?: AssistantProposal | null;
  issues?: string[];
}

export interface AssistantRequest {
  messages: { role: 'user' | 'assistant'; text: string; proposal?: AssistantProposal | null }[];
  current: FloorPlanPayload;
}

/** Las mesas nuevas de la propuesta: las que hay que dar de alta antes de aplicarla. */
export function newTablesOf(proposal: AssistantProposal): AssistantTable[] {
  return proposal.tables.filter((table) => !table.tableId);
}

/**
 * El lienzo con la propuesta encima: tamaño y elementos de la propuesta, las
 * mesas que vienen en su lugar y las que no, sin colocar. `created` trae las
 * mesas nuevas ya dadas de alta, por nombre.
 */
export function applyProposal(
  plan: FloorPlan,
  proposal: AssistantProposal,
  created: ReadonlyMap<string, FloorPlanTable> = new Map(),
): FloorPlan {
  const spots = new Map(
    proposal.tables.flatMap((table) => {
      const id = table.tableId ?? created.get(table.name)?.id;
      return id ? [[id, table] as const] : [];
    }),
  );
  const placementOf = (id: string): FloorPlanTable['placement'] => {
    const spot = spots.get(id);
    return spot
      ? { x: spot.x, y: spot.y, w: spot.w, h: spot.h, rotation: spot.rotation, shape: spot.shape }
      : null;
  };

  const known = new Set(plan.tables.map((table) => table.id));
  const added = [...created.values()].filter((table) => !known.has(table.id));

  return {
    ...plan,
    cols: proposal.cols,
    rows: proposal.rows,
    tables: [...plan.tables, ...added].map((table) => ({
      ...table,
      placement: placementOf(table.id),
    })),
    elements: proposal.elements.map((element) => ({ ...element })),
  };
}

/** "8 mesas (2 nuevas) · 6 elementos · 10 × 7 m" para la tarjeta de la propuesta. */
export function proposalSummary(proposal: AssistantProposal): string {
  const tables = proposal.tables.length;
  const fresh = newTablesOf(proposal).length;
  const elements = proposal.elements.length;
  const meters = (cells: number) => (cells / 2).toLocaleString('es-MX');

  return [
    `${tables} ${tables === 1 ? 'mesa' : 'mesas'}${fresh ? ` (${fresh} ${fresh === 1 ? 'nueva' : 'nuevas'})` : ''}`,
    `${elements} ${elements === 1 ? 'elemento' : 'elementos'}`,
    `${meters(proposal.cols)} × ${meters(proposal.rows)} m`,
  ].join(' · ');
}
