import type { Provider } from '@nestjs/common';

import { UpdateResourceApi } from './update-resource.api';
import { UpdateResourceService } from './update-resource.service';

export * from './update-resource.api';

export const UpdateResourceProvider: Provider = {
  provide: UpdateResourceApi,
  useClass: UpdateResourceService,
};
