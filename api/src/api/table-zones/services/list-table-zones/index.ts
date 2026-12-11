import type { Provider } from '@nestjs/common';

import { ListTableZonesApi } from './list-table-zones.api';
import { ListTableZonesService } from './list-table-zones.service';

export * from './list-table-zones.api';

export const ListTableZonesProvider: Provider = {
  provide: ListTableZonesApi,
  useClass: ListTableZonesService,
};
