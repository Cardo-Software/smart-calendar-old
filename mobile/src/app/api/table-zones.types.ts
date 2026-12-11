/**
 * Zona de un restaurante (terraza, primer piso…) que agrupa mesas. Puede
 * abrir a otra hora que el restaurante; sin horario propio sigue el suyo.
 */
export interface TableZone {
  id: string;
  name: string;
  /** Su propio horario, o null si sigue el del restaurante. */
  hours: ZoneHours | null;
  /** Mesas activas en la zona. */
  tableCount: number;
}

/** Como el del restaurante: una apertura y un cierre los días que abre. */
export interface ZoneHours {
  /** 0 = domingo ... 6 = sábado. */
  weekdays: number[];
  /** HH:MM. */
  opensAt: string;
  closesAt: string;
}

/** La zona tal como la trae una mesa. */
export interface ZoneRef {
  id: string;
  name: string;
}

export interface CreateTableZoneRequest {
  name: string;
  /** Null o ausente: sigue el horario del restaurante. */
  hours?: ZoneHours | null;
}

/** Parcial: sólo los campos presentes se modifican; `hours: null` lo quita. */
export interface UpdateTableZoneRequest {
  name?: string;
  hours?: ZoneHours | null;
}
