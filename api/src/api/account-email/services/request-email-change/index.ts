import type { Provider } from '@nestjs/common';

import { RequestEmailChangeApi } from './request-email-change.api';
import { RequestEmailChangeService } from './request-email-change.service';

export * from './request-email-change.api';

export const RequestEmailChangeProvider: Provider = {
  provide: RequestEmailChangeApi,
  useClass: RequestEmailChangeService,
};
