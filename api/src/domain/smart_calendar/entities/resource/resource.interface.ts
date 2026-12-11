/** Qué clase de cosa se reserva. */
export const ResourceKind = {
  STAFF: 'STAFF',
  TABLE: 'TABLE',
  ROOM: 'ROOM',
} as const;

export type ResourceKind = (typeof ResourceKind)[keyof typeof ResourceKind];

export const RESOURCE_KINDS = Object.values(ResourceKind);

/** Cómo se dibuja una mesa en el plano. */
export const TableShape = {
  ROUND: 'ROUND',
  SQUARE: 'SQUARE',
  RECT: 'RECT',
} as const;

export type TableShape = (typeof TableShape)[keyof typeof TableShape];

export const TABLE_SHAPES = Object.values(TableShape);

/** Un profesional, una mesa o una sala. Sustituye al "barbero" del piloto. */
export interface IResource {
  id: string;
  business_id: string;
  name: string;
  kind: ResourceKind;
  /** Especialidad de un profesional, nota de una sala, etc. */
  description: string | null;
  /** Zona de la mesa (terraza, primer piso...); sólo en TABLE. */
  zone_id: string | null;
  /**
   * Lugar de la mesa en el plano de su zona, en celdas. Las seis van juntas:
   * plan_x en null = sin colocar. plan_w y plan_h son lo que ocupa ya girada;
   * plan_rotation (0/90/180/270) sólo orienta el dibujo.
   */
  plan_x: number | null;
  plan_y: number | null;
  plan_w: number | null;
  plan_h: number | null;
  plan_rotation: number | null;
  plan_shape: TableShape | null;
  /** URL pública de la foto (en el bucket). Las aún sin migrar siguen siendo
   *  data URL. */
  photo: string | null;
  /** Comensales máximos; sólo tiene sentido en TABLE/ROOM. */
  capacity: number | null;
  /** Baja lógica: un recurso con reservas históricas nunca se borra. */
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}
