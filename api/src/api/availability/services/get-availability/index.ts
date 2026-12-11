import type { Provider } from '@nestjs/common';

import { GetAvailabilityApi } from './get-availability.api';
import { GetAvailabilityService } from './get-availability.service';

export * from './get-availability.api';

export const GetAvailabilityProvider: Provider = {
  provide: GetAvailabilityApi,
  useClass: GetAvailabilityService,
};
