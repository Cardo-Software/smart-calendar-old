import type { Provider } from '@nestjs/common';

import { GetTableSlotsApi } from './get-table-slots.api';
import { GetTableSlotsService } from './get-table-slots.service';

export * from './get-table-slots.api';

export const GetTableSlotsProvider: Provider = {
  provide: GetTableSlotsApi,
  useClass: GetTableSlotsService,
};
