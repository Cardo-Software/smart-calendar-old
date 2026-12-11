import type { RequestActor } from '../../../authentication';
import type { DesignFloorPlanDto, FloorPlanAssistantView } from '../../dto';

/**
 * Un turno del asistente que diseña el plano con Claude: responde al dueño
 * con una pregunta o con un plano completo para el lienzo `planId`. No guarda
 * nada; el editor muestra la propuesta y el dueño decide.
 */
export abstract class DesignFloorPlanApi {
  abstract execute(
    actor: RequestActor,
    planId: string,
    dto: DesignFloorPlanDto,
  ): Promise<FloorPlanAssistantView>;
}
