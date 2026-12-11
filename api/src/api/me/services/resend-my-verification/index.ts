import type { Provider } from '@nestjs/common';

import { ResendMyVerificationApi } from './resend-my-verification.api';
import { ResendMyVerificationService } from './resend-my-verification.service';

export * from './resend-my-verification.api';

export const ResendMyVerificationProvider: Provider = {
  provide: ResendMyVerificationApi,
  useClass: ResendMyVerificationService,
};
