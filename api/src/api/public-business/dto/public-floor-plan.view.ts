import type { AvailabilitySlotView } from '../../availability';
import type {
  FloorElementView,
  TablePlacementView,
} from '../../floor-plans/dto';

/** Cómo ve el cliente una mesa a la hora que eligió. */
export const PublicTableStatus = {
  /** Se puede reservar. */
  FREE: 'FREE',
  /** Ocupada, cerrada a esa hora o no ofrece el servicio. */
  UNAVAILABLE: 'UNAVAILABLE',
  /** No caben los comensales. */
  TOO_SMALL: 'TOO_SMALL',
} as const;

export type PublicTableStatus =
  (typeof PublicTableStatus)[keyof typeof PublicTableStatus];

export interface PublicFloorTableView {
  id: string;
  name: string;
  capacity: number | null;
  status: PublicTableStatus;
  /** Null en las mesas que el dueño no colocó (van en `unplaced`). */
  placement: TablePlacementView | null;
}

export interface PublicFloorPlanCanvasView {
  /** `main` o el id de la zona. */
  id: string;
  /** Nombre de la zona; null en el lienzo del negocio. */
  name: string | null;
  cols: number;
  rows: number;
  tables: PublicFloorTableView[];
  elements: FloorElementView[];
}

/** El plano a una hora: sólo los lienzos con alguna mesa colocada. */
export interface PublicFloorPlanView {
  date: string;
  time: string;
  serviceId: string;
  partySize: number;
  plans: PublicFloorPlanCanvasView[];
  /** Mesas activas fuera del plano, para ofrecerlas en lista. */
  unplaced: PublicFloorTableView[];
}

/** Horas del día con al menos una mesa libre para el grupo. */
export interface TableSlotsView {
  date: string;
  serviceId: string;
  partySize: number;
  durationMinutes: number;
  slots: AvailabilitySlotView[];
}
