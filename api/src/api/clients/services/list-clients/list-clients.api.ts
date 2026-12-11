import type { RequestActor } from '../../../authentication';
import type { Paginated } from '../../../common/envelope';
import type { ClientView, ListClientsQuery } from '../../dto';

/** Búsqueda paginada de clientes del negocio. */
export abstract class ListClientsApi {
  abstract execute(
    actor: RequestActor,
    query: ListClientsQuery,
  ): Promise<Paginated<ClientView>>;
}
