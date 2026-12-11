import type { Provider } from '@nestjs/common';

import { RequestClientDeletionApi } from './request-client-deletion.api';
import { RequestClientDeletionService } from './request-client-deletion.service';

export * from './request-client-deletion.api';

export const RequestClientDeletionProvider: Provider = {
  provide: RequestClientDeletionApi,
  useClass: RequestClientDeletionService,
};
