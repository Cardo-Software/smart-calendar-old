import { IAdapter } from '../../../../common/interfaces';
import type { ClientRecord } from '../client.record';

/** Siempre acotado al tenant: un id de otro negocio devuelve null. */
export interface GetClientByIdQuery {
  businessId: string;
  id: string;
}

export abstract class GetClientByIdAdapterApi extends IAdapter<
  GetClientByIdQuery,
  Promise<ClientRecord | null>
> {}
