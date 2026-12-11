import type { Provider } from '@nestjs/common';

import { RequestAccountOtpApi } from './request-account-otp.api';
import { RequestAccountOtpService } from './request-account-otp.service';

export * from './request-account-otp.api';

export const RequestAccountOtpProvider: Provider = {
  provide: RequestAccountOtpApi,
  useClass: RequestAccountOtpService,
};
