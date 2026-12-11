import type { Provider } from '@nestjs/common';

import { ReplaceScheduleApi } from './replace-schedule.api';
import { ReplaceScheduleService } from './replace-schedule.service';

export * from './replace-schedule.api';

export const ReplaceScheduleProvider: Provider = {
  provide: ReplaceScheduleApi,
  useClass: ReplaceScheduleService,
};
