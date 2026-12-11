import type { Provider } from '@nestjs/common';

import { ConfirmEmailChangeApi } from './confirm-email-change.api';
import { ConfirmEmailChangeService } from './confirm-email-change.service';

export * from './confirm-email-change.api';

export const ConfirmEmailChangeProvider: Provider = {
  provide: ConfirmEmailChangeApi,
  useClass: ConfirmEmailChangeService,
};
