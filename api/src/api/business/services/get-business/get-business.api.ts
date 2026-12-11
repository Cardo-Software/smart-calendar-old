import type { RequestActor } from '../../../authentication';
import type { BusinessView } from '../../dto';

/** El negocio del actor (tenant del JWT). */
export abstract class GetBusinessApi {
  abstract execute(actor: RequestActor): Promise<BusinessView>;
}
