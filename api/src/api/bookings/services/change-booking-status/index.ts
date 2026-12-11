import type { Provider } from '@nestjs/common';

import { ChangeBookingStatusApi } from './change-booking-status.api';
import { ChangeBookingStatusService } from './change-booking-status.service';

export * from './change-booking-status.api';

export const ChangeBookingStatusProvider: Provider = {
  provide: ChangeBookingStatusApi,
  useClass: ChangeBookingStatusService,
};
