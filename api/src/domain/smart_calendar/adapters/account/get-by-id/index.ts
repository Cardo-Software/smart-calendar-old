import type { Provider } from '@nestjs/common';

import { GetAccountByIdAdapter } from './get-by-id.adapter';
import { GetAccountByIdAdapterApi } from './get-by-id.adapter.api';

export * from './get-by-id.adapter.api';

export const GetAccountByIdProvider: Provider = {
  provide: GetAccountByIdAdapterApi,
  useClass: GetAccountByIdAdapter,
};
