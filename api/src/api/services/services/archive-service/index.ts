import type { Provider } from '@nestjs/common';

import { ArchiveServiceApi } from './archive-service.api';
import { ArchiveServiceService } from './archive-service.service';

export * from './archive-service.api';

export const ArchiveServiceProvider: Provider = {
  provide: ArchiveServiceApi,
  useClass: ArchiveServiceService,
};
