import type { ResourceKind } from '../business/business.models';
import type { ZoneRef } from './table-zones.models';

export interface Resource {
  id: string;
  name: string;
  kind: ResourceKind;
  description: string | null;
  photo: string | null;
  capacity: number | null;
  /** Zona de la mesa (terraza, primer piso…), si tiene. */
  zone: ZoneRef | null;
}

/** Tramo del horario semanal; 0 = domingo ... 6 = sábado. */
export interface ScheduleEntry {
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface ResourceDetail extends Resource {
  schedule: ScheduleEntry[];
  serviceIds: string[];
}

export interface PortfolioItem {
  id: string;
  beforePhoto: string;
  afterPhoto: string;
}

export interface CreateResourcePayload {
  name: string;
  kind?: ResourceKind;
  description?: string | null;
  capacity?: number | null;
  /** Sólo mesas; null = sin zona. */
  zoneId?: string | null;
}

export type UpdateResourcePayload = Partial<
  Pick<Resource, 'name' | 'description' | 'photo' | 'capacity'> & { zoneId: string | null }
>;
