import type { Provider } from '@nestjs/common';

import { ConfirmClientDeletionApi } from './confirm-client-deletion.api';
import { ConfirmClientDeletionService } from './confirm-client-deletion.service';

export * from './confirm-client-deletion.api';

export const ConfirmClientDeletionProvider: Provider = {
  provide: ConfirmClientDeletionApi,
  useClass: ConfirmClientDeletionService,
};
