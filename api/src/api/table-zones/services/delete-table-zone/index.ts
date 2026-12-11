import type { Provider } from '@nestjs/common';

import { DeleteTableZoneApi } from './delete-table-zone.api';
import { DeleteTableZoneService } from './delete-table-zone.service';

export * from './delete-table-zone.api';

export const DeleteTableZoneProvider: Provider = {
  provide: DeleteTableZoneApi,
  useClass: DeleteTableZoneService,
};
