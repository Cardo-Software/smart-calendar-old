import type { TableShape } from '../../../domain/smart_calendar/entities';
import type { FloorElementView } from './floor-plan.view';

/** Una mesa de la propuesta: una que ya existe (`tableId`) o una por crear. */
export interface AssistantTableView {
  /** Null = mesa nueva: el editor la da de alta al aplicar la propuesta. */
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

/** El plano que propone el asistente para el lienzo abierto. No se guarda solo. */
export interface AssistantProposalView {
  cols: number;
  rows: number;
  tables: AssistantTableView[];
  elements: Omit<FloorElementView, 'id'>[];
}

export interface FloorPlanAssistantView {
  /** Lo que dice el asistente: una pregunta, o qué propone y por qué. */
  reply: string;
  /** Null cuando el asistente sólo pregunta o responde. */
  proposal: AssistantProposalView | null;
  /** Lo que quedó mal en la propuesta después de pedirle que lo corrija. */
  issues: string[];
}
