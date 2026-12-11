import type { Provider } from '@nestjs/common';

import { GetPublicBusinessApi } from './get-public-business.api';
import { GetPublicBusinessService } from './get-public-business.service';

export * from './get-public-business.api';

export const GetPublicBusinessProvider: Provider = {
  provide: GetPublicBusinessApi,
  useClass: GetPublicBusinessService,
};
