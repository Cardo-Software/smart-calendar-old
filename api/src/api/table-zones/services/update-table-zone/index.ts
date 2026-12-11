import type { Provider } from '@nestjs/common';

import { UpdateTableZoneApi } from './update-table-zone.api';
import { UpdateTableZoneService } from './update-table-zone.service';

export * from './update-table-zone.api';

export const UpdateTableZoneProvider: Provider = {
  provide: UpdateTableZoneApi,
  useClass: UpdateTableZoneService,
};
