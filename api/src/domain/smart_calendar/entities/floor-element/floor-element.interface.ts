/** Lo fijo que se dibuja en el plano y no se reserva. */
export const FloorElementKind = {
  WALL: 'WALL',
  DOOR: 'DOOR',
  WINDOW: 'WINDOW',
  BAR: 'BAR',
  KITCHEN: 'KITCHEN',
  RESTROOM: 'RESTROOM',
  PLANT: 'PLANT',
  LABEL: 'LABEL',
} as const;

export type FloorElementKind =
  (typeof FloorElementKind)[keyof typeof FloorElementKind];

export const FLOOR_ELEMENT_KINDS = Object.values(FloorElementKind);

/**
 * Elemento fijo del plano de un restaurante (barra, puerta, ventana...), para
 * que el cliente se ubique. Va en el lienzo de una zona o, sin zona, en el
 * del negocio.
 */
export interface IFloorElement {
  id: string;
  business_id: string;
  /** Null = lienzo del negocio. */
  zone_id: string | null;
  kind: FloorElementKind;
  /** Texto del LABEL; nombre opcional del resto. */
  label: string | null;
  /** En celdas; w y h ya girados, como en las mesas. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0, 90, 180 o 270. */
  rotation: number;
  created_at: Date;
}
