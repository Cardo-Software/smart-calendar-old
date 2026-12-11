import type { ResourceEntity } from '../../../domain/smart_calendar/entities';

type PlacementColumns = Pick<
  ResourceEntity,
  'plan_x' | 'plan_y' | 'plan_w' | 'plan_h' | 'plan_rotation' | 'plan_shape'
>;

/**
 * Las seis columnas de una mesa sin colocar en el plano. Se aplica cuando la
 * mesa cambia de zona, pierde la suya o se archiva: sus coordenadas eran de
 * otro lienzo.
 */
export const NO_PLACEMENT: PlacementColumns = {
  plan_x: null,
  plan_y: null,
  plan_w: null,
  plan_h: null,
  plan_rotation: null,
  plan_shape: null,
};

export function isPlaced(table: Pick<ResourceEntity, 'plan_x'>): boolean {
  return table.plan_x !== null;
}
