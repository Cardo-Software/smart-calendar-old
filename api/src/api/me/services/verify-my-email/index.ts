import type { Provider } from '@nestjs/common';

import { VerifyMyEmailApi } from './verify-my-email.api';
import { VerifyMyEmailService } from './verify-my-email.service';

export * from './verify-my-email.api';

export const VerifyMyEmailProvider: Provider = {
  provide: VerifyMyEmailApi,
  useClass: VerifyMyEmailService,
};
