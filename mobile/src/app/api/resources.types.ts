import type { PortfolioItem, ResourceKind, ScheduleEntry } from './public-business.types';
import type { ZoneRef } from './table-zones.types';

export type { PortfolioItem, ResourceKind, ScheduleEntry };

/** Recurso como lo lista el panel: en una barbería, el barbero. */
export interface Resource {
  id: string;
  name: string;
  kind: ResourceKind;
  description: string | null;
  photo: string | null;
  /** Comensales que admite; sólo tiene sentido en mesas. */
  capacity: number | null;
  /** Zona de la mesa (terraza, primer piso…), si tiene. */
  zone: ZoneRef | null;
}

/** La ficha completa: con su semana y lo que ofrece. */
export interface ResourceDetail extends Resource {
  schedule: ScheduleEntry[];
  serviceIds: string[];
}

export interface CreateResourceRequest {
  name: string;
  /** Si falta, el backend lo deriva del giro del negocio. */
  kind?: ResourceKind;
  description?: string | null;
  /** Obligatorio para mesas. */
  capacity?: number | null;
  /** Sólo mesas; null = sin zona. */
  zoneId?: string | null;
}

/** Parcial: sólo los campos presentes se modifican. */
export interface UpdateResourceRequest {
  name?: string;
  description?: string | null;
  /** Data URL para subir una foto nueva, la URL actual para dejarla o null
   *  explícito para quitarla. */
  photo?: string | null;
  capacity?: number | null;
  /** Sólo mesas; null la deja sin zona. */
  zoneId?: string | null;
}

/** Sustituye la semana entera: lo que no venga aquí deja de existir. */
export interface ReplaceScheduleRequest {
  entries: ScheduleEntry[];
}

/** Igual que el horario: se manda la lista completa de lo que ofrece. */
export interface ReplaceResourceServicesRequest {
  serviceIds: string[];
}

/** Y lo mismo con el portafolio. */
export interface ReplacePortfolioRequest {
  items: { beforePhoto: string; afterPhoto: string }[];
}
