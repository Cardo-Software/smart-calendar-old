import type { Provider } from '@nestjs/common';

import { ReminderDispatchesAdapter } from './reminder-dispatches.adapter';
import { ReminderDispatchesApi } from './reminder-dispatches.adapter.api';
import { ReminderTargetsAdapter } from './reminder-targets.adapter';
import { ReminderTargetsApi } from './reminder-targets.adapter.api';

export * from './reminder-dispatches.adapter.api';
export * from './reminder-targets.adapter.api';
export * from './reminder.records';

export const ReminderTargetsProvider: Provider = {
  provide: ReminderTargetsApi,
  useClass: ReminderTargetsAdapter,
};

export const ReminderDispatchesProvider: Provider = {
  provide: ReminderDispatchesApi,
  useClass: ReminderDispatchesAdapter,
};
