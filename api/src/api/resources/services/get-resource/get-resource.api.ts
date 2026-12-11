import type { RequestActor } from '../../../authentication';
import type { ResourceDetailView } from '../../dto';

/** Ficha completa: datos, horario y servicios que ofrece. */
export abstract class GetResourceApi {
  abstract execute(
    actor: RequestActor,
    resourceId: string,
  ): Promise<ResourceDetailView>;
}
