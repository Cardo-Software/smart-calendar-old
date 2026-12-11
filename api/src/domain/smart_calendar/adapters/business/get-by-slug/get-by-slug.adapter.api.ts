import { IAdapter } from '../../../../common/interfaces';
import type { BusinessRecord } from '../business.record';

export interface GetBusinessBySlugQuery {
  slug: string;
}

/** Puerto: negocio por su slug público. */
export abstract class GetBusinessBySlugAdapterApi extends IAdapter<
  GetBusinessBySlugQuery,
  Promise<BusinessRecord | null>
> {}
