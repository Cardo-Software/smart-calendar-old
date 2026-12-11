import type { Provider } from '@nestjs/common';

import { GetAccountByEmailAdapter } from './get-by-email.adapter';
import { GetAccountByEmailAdapterApi } from './get-by-email.adapter.api';

export * from './get-by-email.adapter.api';

export const GetAccountByEmailProvider: Provider = {
  provide: GetAccountByEmailAdapterApi,
  useClass: GetAccountByEmailAdapter,
};
