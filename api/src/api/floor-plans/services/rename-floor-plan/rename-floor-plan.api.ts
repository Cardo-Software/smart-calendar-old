import type { RequestActor } from '../../../authentication';
import type { FloorPlanView } from '../../dto';

/**
 * Cambia el nombre de un plano: el del principal (`main`) o el de su zona.
 */
export abstract class RenameFloorPlanApi {
  abstract execute(
    actor: RequestActor,
    planId: string,
    name: string | null,
  ): Promise<FloorPlanView>;
}
