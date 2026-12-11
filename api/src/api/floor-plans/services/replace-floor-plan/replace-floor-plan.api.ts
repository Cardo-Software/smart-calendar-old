import type { RequestActor } from '../../../authentication';
import type { FloorPlanView, ReplaceFloorPlanDto } from '../../dto';

/**
 * Guarda un lienzo completo: tamaño, lugar de sus mesas (las que no vienen
 * quedan sin colocar) y elementos fijos. `planId` es `main` o el id de una
 * zona.
 */
export abstract class ReplaceFloorPlanApi {
  abstract execute(
    actor: RequestActor,
    planId: string,
    plan: ReplaceFloorPlanDto,
  ): Promise<FloorPlanView>;
}
