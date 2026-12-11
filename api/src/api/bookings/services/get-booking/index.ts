import type { Provider } from '@nestjs/common';

import { GetBookingApi } from './get-booking.api';
import { GetBookingService } from './get-booking.service';

export * from './get-booking.api';

export const GetBookingProvider: Provider = {
  provide: GetBookingApi,
  useClass: GetBookingService,
};
