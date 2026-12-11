import type { Provider } from '@nestjs/common';

import { ConfirmBusinessDeletionApi } from './confirm-business-deletion.api';
import { ConfirmBusinessDeletionService } from './confirm-business-deletion.service';

export * from './confirm-business-deletion.api';

export const ConfirmBusinessDeletionProvider: Provider = {
  provide: ConfirmBusinessDeletionApi,
  useClass: ConfirmBusinessDeletionService,
};
