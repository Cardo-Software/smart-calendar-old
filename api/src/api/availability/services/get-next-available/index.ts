import type { Provider } from '@nestjs/common';

import { GetNextAvailableSlotApi } from './get-next-available.api';
import { GetNextAvailableSlotService } from './get-next-available.service';

export * from './get-next-available.api';

export const GetNextAvailableSlotProvider: Provider = {
  provide: GetNextAvailableSlotApi,
  useClass: GetNextAvailableSlotService,
};
