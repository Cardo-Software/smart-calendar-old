import type { Provider } from '@nestjs/common';

import { WatchPublicBusinessApi } from './watch-public-business.api';
import { WatchPublicBusinessService } from './watch-public-business.service';

export * from './watch-public-business.api';

export const WatchPublicBusinessProvider: Provider = {
  provide: WatchPublicBusinessApi,
  useClass: WatchPublicBusinessService,
};
