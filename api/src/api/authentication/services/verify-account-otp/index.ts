import type { Provider } from '@nestjs/common';

import { VerifyAccountOtpApi } from './verify-account-otp.api';
import { VerifyAccountOtpService } from './verify-account-otp.service';

export * from './verify-account-otp.api';

export const VerifyAccountOtpProvider: Provider = {
  provide: VerifyAccountOtpApi,
  useClass: VerifyAccountOtpService,
};
