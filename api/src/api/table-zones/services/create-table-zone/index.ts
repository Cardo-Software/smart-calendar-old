import type { Provider } from '@nestjs/common';

import { CreateTableZoneApi } from './create-table-zone.api';
import { CreateTableZoneService } from './create-table-zone.service';

export * from './create-table-zone.api';

export const CreateTableZoneProvider: Provider = {
  provide: CreateTableZoneApi,
  useClass: CreateTableZoneService,
};
