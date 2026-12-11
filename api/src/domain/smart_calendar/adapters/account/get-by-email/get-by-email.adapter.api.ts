import { IAdapter } from '../../../../common/interfaces';
import type { AccountCredentialsRecord } from '../account.record';

export interface GetAccountByEmailQuery {
  email: string;
}

/** Puerto de login: cuenta con hash por email (único global). */
export abstract class GetAccountByEmailAdapterApi extends IAdapter<
  GetAccountByEmailQuery,
  Promise<AccountCredentialsRecord | null>
> {}
