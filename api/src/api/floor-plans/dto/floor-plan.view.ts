import type {
  FloorElementEntity,
  FloorElementKind,
  ResourceEntity,
  TableShape,
} from '../../../domain/smart_calendar/entities';
import type { FloorPlanCanvas } from '../support/load-floor-plans';

/** Dónde está una mesa, en celdas. */
export interface TablePlacementView {
  x: number;
  y: number;
  /** Lo que ocupa ya girada. */
  w: number;
  h: number;
  /** 0, 90, 180 o 270: sólo orienta el dibujo. */
  rotation: number;
  shape: TableShape;
}

export interface FloorPlanTableView {
  id: string;
  name: string;
  capacity: number | null;
  /** Null = la mesa todavía no está en el plano. */
  placement: TablePlacementView | null;
}

export interface FloorElementView {
  id: string;
  kind: FloorElementKind;
  label: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
}

/** Un lienzo tal como lo edita el dueño. */
export interface FloorPlanView {
  /** `main` (mesas sin zona) o el id de la zona. */
  id: string;
  zoneId: string | null;
  /** Nombre de la zona; null en el lienzo del negocio. */
  name: string | null;
  cols: number;
  rows: number;
  tables: FloorPlanTableView[];
  elements: FloorElementView[];
}

export function toTablePlacementView(
  table: ResourceEntity,
): TablePlacementView | null {
  if (
    table.plan_x === null ||
    table.plan_y === null ||
    table.plan_w === null ||
    table.plan_h === null ||
    table.plan_shape === null
  ) {
    return null;
  }

  return {
    x: table.plan_x,
    y: table.plan_y,
    w: table.plan_w,
    h: table.plan_h,
    rotation: table.plan_rotation ?? 0,
    shape: table.plan_shape,
  };
}

export function toFloorElementView(
  element: FloorElementEntity,
): FloorElementView {
  return {
    id: element.id,
    kind: element.kind,
    label: element.label,
    x: element.x,
    y: element.y,
    w: element.w,
    h: element.h,
    rotation: element.rotation,
  };
}

export function toFloorPlanView(canvas: FloorPlanCanvas): FloorPlanView {
  return {
    id: canvas.id,
    zoneId: canvas.zoneId,
    name: canvas.name,
    cols: canvas.cols,
    rows: canvas.rows,
    tables: canvas.tables.map((table) => ({
      id: table.id,
      name: table.name,
      capacity: table.capacity,
      placement: toTablePlacementView(table),
    })),
    elements: canvas.elements.map(toFloorElementView),
  };
}
