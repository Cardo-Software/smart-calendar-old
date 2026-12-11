import type { Provider } from '@nestjs/common';

import { ListResourcesApi } from './list-resources.api';
import { ListResourcesService } from './list-resources.service';

export * from './list-resources.api';

export const ListResourcesProvider: Provider = {
  provide: ListResourcesApi,
  useClass: ListResourcesService,
};
