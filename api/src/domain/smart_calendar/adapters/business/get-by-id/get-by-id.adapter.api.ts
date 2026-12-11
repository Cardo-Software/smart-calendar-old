import { IAdapter } from '../../../../common/interfaces';
import type { BusinessRecord } from '../business.record';

export interface GetBusinessByIdQuery {
  id: string;
}

/** Puerto: negocio por id (el tenant del actor). */
export abstract class GetBusinessByIdAdapterApi extends IAdapter<
  GetBusinessByIdQuery,
  Promise<BusinessRecord | null>
> {}
