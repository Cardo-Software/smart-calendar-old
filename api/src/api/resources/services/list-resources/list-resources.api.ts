import type { RequestActor } from '../../../authentication';
import type { ResourceView } from '../../dto';

/** Recursos activos del negocio del actor. */
export abstract class ListResourcesApi {
  abstract execute(actor: RequestActor): Promise<ResourceView[]>;
}
