import type { Provider } from '@nestjs/common';

import { RequestClientOtpApi } from './request-client-otp.api';
import { RequestClientOtpService } from './request-client-otp.service';

export * from './request-client-otp.api';

export const RequestClientOtpProvider: Provider = {
  provide: RequestClientOtpApi,
  useClass: RequestClientOtpService,
};
