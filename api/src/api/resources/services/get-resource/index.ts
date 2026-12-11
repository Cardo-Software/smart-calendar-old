import type { Provider } from '@nestjs/common';

import { GetResourceApi } from './get-resource.api';
import { GetResourceService } from './get-resource.service';

export * from './get-resource.api';

export const GetResourceProvider: Provider = {
  provide: GetResourceApi,
  useClass: GetResourceService,
};
