import type { Provider } from '@nestjs/common';

import { RequestBusinessDeletionApi } from './request-business-deletion.api';
import { RequestBusinessDeletionService } from './request-business-deletion.service';

export * from './request-business-deletion.api';

export const RequestBusinessDeletionProvider: Provider = {
  provide: RequestBusinessDeletionApi,
  useClass: RequestBusinessDeletionService,
};
