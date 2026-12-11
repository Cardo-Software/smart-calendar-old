import type { Provider } from '@nestjs/common';

import { ReplaceOpeningHoursApi } from './replace-opening-hours.api';
import { ReplaceOpeningHoursService } from './replace-opening-hours.service';

export * from './replace-opening-hours.api';

export const ReplaceOpeningHoursProvider: Provider = {
  provide: ReplaceOpeningHoursApi,
  useClass: ReplaceOpeningHoursService,
};
