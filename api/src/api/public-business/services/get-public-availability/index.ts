import type { Provider } from '@nestjs/common';

import { GetPublicAvailabilityApi } from './get-public-availability.api';
import { GetPublicAvailabilityService } from './get-public-availability.service';

export * from './get-public-availability.api';

export const GetPublicAvailabilityProvider: Provider = {
  provide: GetPublicAvailabilityApi,
  useClass: GetPublicAvailabilityService,
};
