import { IAdapter } from '../../../../common/interfaces';
import type { AccountRecord } from '../account.record';

export interface GetAccountByIdQuery {
  id: string;
}

/** Puerto: cuenta sin hash por id (refresco de sesión, perfil). */
export abstract class GetAccountByIdAdapterApi extends IAdapter<
  GetAccountByIdQuery,
  Promise<AccountRecord | null>
> {}
