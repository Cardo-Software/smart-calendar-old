import type { Provider } from '@nestjs/common';

import { ReplaceResourceServicesApi } from './replace-services.api';
import { ReplaceResourceServicesService } from './replace-services.service';

export * from './replace-services.api';

export const ReplaceResourceServicesProvider: Provider = {
  provide: ReplaceResourceServicesApi,
  useClass: ReplaceResourceServicesService,
};
