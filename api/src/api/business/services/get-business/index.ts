import type { Provider } from '@nestjs/common';

import { GetBusinessApi } from './get-business.api';
import { GetBusinessService } from './get-business.service';

export * from './get-business.api';

export const GetBusinessProvider: Provider = {
  provide: GetBusinessApi,
  useClass: GetBusinessService,
};
