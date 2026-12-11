import { IAdapter } from '../../../../common/interfaces';
import type { ClientCredentialsRecord } from '../client.record';

/**
 * El cliente entra con su correo, único dentro del negocio (ADR 0003). El
 * teléfono ya no sirve para entrar: el código llega al correo.
 */
export interface GetClientCredentialsQuery {
  businessId: string;
  email: string;
}

/** Puerto de login del cliente: ficha con hash. */
export abstract class GetClientCredentialsAdapterApi extends IAdapter<
  GetClientCredentialsQuery,
  Promise<ClientCredentialsRecord | null>
> {}
