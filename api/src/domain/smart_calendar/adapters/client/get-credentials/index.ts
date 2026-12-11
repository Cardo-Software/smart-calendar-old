import type { Provider } from '@nestjs/common';

import { GetClientCredentialsAdapter } from './get-credentials.adapter';
import { GetClientCredentialsAdapterApi } from './get-credentials.adapter.api';

export * from './get-credentials.adapter.api';

export const GetClientCredentialsProvider: Provider = {
  provide: GetClientCredentialsAdapterApi,
  useClass: GetClientCredentialsAdapter,
};
