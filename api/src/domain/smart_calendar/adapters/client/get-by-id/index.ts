import type { Provider } from '@nestjs/common';

import { GetClientByIdAdapter } from './get-by-id.adapter';
import { GetClientByIdAdapterApi } from './get-by-id.adapter.api';

export * from './get-by-id.adapter.api';

export const GetClientByIdProvider: Provider = {
  provide: GetClientByIdAdapterApi,
  useClass: GetClientByIdAdapter,
};
