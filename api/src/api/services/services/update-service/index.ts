import type { Provider } from '@nestjs/common';

import { UpdateServiceApi } from './update-service.api';
import { UpdateServiceService } from './update-service.service';

export * from './update-service.api';

export const UpdateServiceProvider: Provider = {
  provide: UpdateServiceApi,
  useClass: UpdateServiceService,
};
