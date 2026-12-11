import type { RequestActor } from '../../../authentication';
import type { FloorPlanView } from '../../dto';

/**
 * Los lienzos del restaurante para el editor: el del negocio (mesas sin
 * zona) y uno por zona, con todas sus mesas, colocadas o no.
 */
export abstract class ListFloorPlansApi {
  abstract execute(actor: RequestActor): Promise<FloorPlanView[]>;
}
