import type { Provider } from '@nestjs/common';

import { RequestConfirmationApi } from './request-confirmation.api';
import { RequestConfirmationService } from './request-confirmation.service';

export * from './request-confirmation.api';

export const RequestConfirmationProvider: Provider = {
  provide: RequestConfirmationApi,
  useClass: RequestConfirmationService,
};
