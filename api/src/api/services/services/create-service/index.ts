import type { Provider } from '@nestjs/common';

import { CreateServiceApi } from './create-service.api';
import { CreateServiceService } from './create-service.service';

export * from './create-service.api';

export const CreateServiceProvider: Provider = {
  provide: CreateServiceApi,
  useClass: CreateServiceService,
};
