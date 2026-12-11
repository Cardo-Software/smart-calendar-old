import type { Provider } from '@nestjs/common';

import { ListFloorPlansApi } from './list-floor-plans.api';
import { ListFloorPlansService } from './list-floor-plans.service';

export * from './list-floor-plans.api';

export const ListFloorPlansProvider: Provider = {
  provide: ListFloorPlansApi,
  useClass: ListFloorPlansService,
};
