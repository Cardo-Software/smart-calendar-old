import type { Provider } from '@nestjs/common';

import { GetPublicNextAvailableApi } from './get-public-next-available.api';
import { GetPublicNextAvailableService } from './get-public-next-available.service';

export * from './get-public-next-available.api';

export const GetPublicNextAvailableProvider: Provider = {
  provide: GetPublicNextAvailableApi,
  useClass: GetPublicNextAvailableService,
};
