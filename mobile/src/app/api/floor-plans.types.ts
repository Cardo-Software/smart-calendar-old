/**
 * Plano del restaurante: un lienzo por zona y uno del negocio (`main`) para
 * las mesas sin zona. Todo se mide en celdas de una cuadrícula (una celda ≈
 * 50 cm). En la app sólo se mira —el dueño lo arma en la web— y el cliente
 * elige ahí su mesa.
 */

export type TableShape = 'ROUND' | 'SQUARE' | 'RECT';

export type FloorElementKind =
  | 'WALL'
  | 'DOOR'
  | 'WINDOW'
  | 'BAR'
  | 'KITCHEN'
  | 'RESTROOM'
  | 'PLANT'
  | 'LABEL';

/** Un rectángulo de celdas. Paredes y ventanas son líneas: un lado en 0. */
export interface CellBox {
  x: number;
  y: number;
  /** Lo que ocupa ya girado. */
  w: number;
  h: number;
}

export interface TablePlacement extends CellBox {
  /** 0, 90, 180 o 270: sólo orienta el dibujo. */
  rotation: number;
  shape: TableShape;
}

export interface FloorElement extends CellBox {
  id?: string;
  kind: FloorElementKind;
  label: string | null;
  rotation: number;
}

export interface FloorPlanTable {
  id: string;
  name: string;
  capacity: number | null;
  /** Null = todavía no está en el plano. */
  placement: TablePlacement | null;
}

/** GET /floor-plans: un lienzo tal como lo dejó el dueño. */
export interface FloorPlan {
  /** `main` (mesas sin zona) o el id de la zona. */
  id: string;
  zoneId: string | null;
  /** Nombre del plano; null en el principal sin nombre propio. */
  name: string | null;
  cols: number;
  rows: number;
  tables: FloorPlanTable[];
  elements: FloorElement[];
}

/** Cómo ve el cliente una mesa a la hora que eligió. */
export type PublicTableStatus = 'FREE' | 'UNAVAILABLE' | 'TOO_SMALL';

export interface PublicFloorTable {
  id: string;
  name: string;
  capacity: number | null;
  status: PublicTableStatus;
  /** Null en las mesas que el dueño no colocó (van en `unplaced`). */
  placement: TablePlacement | null;
}

export interface PublicFloorPlanCanvas {
  /** `main` o el id de la zona. */
  id: string;
  /** Nombre de la zona; null en el lienzo del negocio. */
  name: string | null;
  cols: number;
  rows: number;
  tables: PublicFloorTable[];
  elements: FloorElement[];
}

export interface PublicFloorPlanQuery {
  /** YYYY-MM-DD. */
  date: string;
  /** HH:MM. */
  time: string;
  serviceId: string;
  partySize: number;
}

/** GET /public/:slug/floor-plan: sólo los lienzos con alguna mesa colocada. */
export interface PublicFloorPlan {
  date: string;
  time: string;
  serviceId: string;
  partySize: number;
  plans: PublicFloorPlanCanvas[];
  /** Mesas activas fuera del plano, para ofrecerlas en lista. */
  unplaced: PublicFloorTable[];
}
