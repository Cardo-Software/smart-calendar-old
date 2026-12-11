import type { Provider } from '@nestjs/common';

import { ListServicesApi } from './list-services.api';
import { ListServicesService } from './list-services.service';

export * from './list-services.api';

export const ListServicesProvider: Provider = {
  provide: ListServicesApi,
  useClass: ListServicesService,
};
