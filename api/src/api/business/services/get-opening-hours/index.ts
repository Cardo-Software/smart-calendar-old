import type { Provider } from '@nestjs/common';

import { GetOpeningHoursApi } from './get-opening-hours.api';
import { GetOpeningHoursService } from './get-opening-hours.service';

export * from './get-opening-hours.api';

export const GetOpeningHoursProvider: Provider = {
  provide: GetOpeningHoursApi,
  useClass: GetOpeningHoursService,
};
