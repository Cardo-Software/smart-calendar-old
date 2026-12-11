import type { Provider } from '@nestjs/common';

import { CreateResourceApi } from './create-resource.api';
import { CreateResourceService } from './create-resource.service';

export * from './create-resource.api';

export const CreateResourceProvider: Provider = {
  provide: CreateResourceApi,
  useClass: CreateResourceService,
};
