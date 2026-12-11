import type { Provider } from '@nestjs/common';

import { RescheduleBookingApi } from './reschedule-booking.api';
import { RescheduleBookingService } from './reschedule-booking.service';

export * from './reschedule-booking.api';

export const RescheduleBookingProvider: Provider = {
  provide: RescheduleBookingApi,
  useClass: RescheduleBookingService,
};
