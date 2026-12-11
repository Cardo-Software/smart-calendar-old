import type { Provider } from '@nestjs/common';

import { ArchiveResourceApi } from './archive-resource.api';
import { ArchiveResourceService } from './archive-resource.service';

export * from './archive-resource.api';

export const ArchiveResourceProvider: Provider = {
  provide: ArchiveResourceApi,
  useClass: ArchiveResourceService,
};
