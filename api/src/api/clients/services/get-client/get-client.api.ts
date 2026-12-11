import type { RequestActor } from '../../../authentication';
import type { ClientDetailView } from '../../dto';

/** Ficha + historial de reservas. */
export abstract class GetClientApi {
  abstract execute(
    actor: RequestActor,
    clientId: string,
  ): Promise<ClientDetailView>;
}
