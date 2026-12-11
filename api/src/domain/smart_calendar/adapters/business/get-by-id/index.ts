import type { Provider } from '@nestjs/common';

import { GetBusinessByIdAdapter } from './get-by-id.adapter';
import { GetBusinessByIdAdapterApi } from './get-by-id.adapter.api';

export * from './get-by-id.adapter.api';

export const GetBusinessByIdProvider: Provider = {
  provide: GetBusinessByIdAdapterApi,
  useClass: GetBusinessByIdAdapter,
};
