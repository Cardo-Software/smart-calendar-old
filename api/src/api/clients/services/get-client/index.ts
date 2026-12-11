import type { Provider } from '@nestjs/common';

import { GetClientApi } from './get-client.api';
import { GetClientService } from './get-client.service';

export * from './get-client.api';

export const GetClientProvider: Provider = {
  provide: GetClientApi,
  useClass: GetClientService,
};
