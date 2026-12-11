import type {
  ResourceEntity,
  ResourceKind,
  ResourcePortfolioItemEntity,
  ResourceScheduleEntity,
} from '../../../domain/smart_calendar/entities';
import { formatDayTime } from '../../common/time';
import type { ZoneRef } from '../support/zone-lookup';

/** Recurso tal como lo muestran las listas (panel y página pública). */
export interface ResourceView {
  id: string;
  name: string;
  kind: ResourceKind;
  description: string | null;
  photo: string | null;
  capacity: number | null;
  /** Zona de la mesa (terraza, primer piso...), si tiene. */
  zone: ZoneRef | null;
}

/** Tramo del horario en la forma que habla la API (HH:MM). */
export interface ScheduleEntryView {
  /** 0 = domingo ... 6 = sábado. */
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface ResourceDetailView extends ResourceView {
  schedule: ScheduleEntryView[];
  /** Servicios que ofrece. */
  serviceIds: string[];
}

export interface PortfolioItemView {
  id: string;
  beforePhoto: string;
  afterPhoto: string;
}

export function toResourceView(
  entity: ResourceEntity,
  zone: ZoneRef | null,
): ResourceView {
  return {
    id: entity.id,
    name: entity.name,
    kind: entity.kind,
    description: entity.description,
    photo: entity.photo,
    capacity: entity.capacity,
    zone,
  };
}

export function toScheduleEntryView(
  entity: ResourceScheduleEntity,
): ScheduleEntryView {
  return {
    weekday: entity.weekday,
    startTime: formatDayTime(entity.start_minute),
    endTime: formatDayTime(entity.end_minute),
  };
}

export function toResourceDetailView(
  entity: ResourceEntity,
  zone: ZoneRef | null,
  schedule: readonly ResourceScheduleEntity[],
  serviceIds: readonly string[],
): ResourceDetailView {
  return {
    ...toResourceView(entity, zone),
    schedule: schedule.map(toScheduleEntryView),
    serviceIds: [...serviceIds],
  };
}

export function toPortfolioItemView(
  entity: ResourcePortfolioItemEntity,
): PortfolioItemView {
  return {
    id: entity.id,
    beforePhoto: entity.before_photo,
    afterPhoto: entity.after_photo,
  };
}
