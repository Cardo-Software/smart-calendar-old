import type { Provider } from '@nestjs/common';

import { VerifyClientOtpApi } from './verify-client-otp.api';
import { VerifyClientOtpService } from './verify-client-otp.service';

export * from './verify-client-otp.api';

export const VerifyClientOtpProvider: Provider = {
  provide: VerifyClientOtpApi,
  useClass: VerifyClientOtpService,
};
