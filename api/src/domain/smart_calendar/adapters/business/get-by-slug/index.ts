import type { Provider } from '@nestjs/common';

import { GetBusinessBySlugAdapter } from './get-by-slug.adapter';
import { GetBusinessBySlugAdapterApi } from './get-by-slug.adapter.api';

export * from './get-by-slug.adapter.api';

export const GetBusinessBySlugProvider: Provider = {
  provide: GetBusinessBySlugAdapterApi,
  useClass: GetBusinessBySlugAdapter,
};
