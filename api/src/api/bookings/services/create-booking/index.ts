import type { Provider } from '@nestjs/common';

import { CreateBookingApi } from './create-booking.api';
import { CreateBookingService } from './create-booking.service';

export * from './create-booking.api';

export const CreateBookingProvider: Provider = {
  provide: CreateBookingApi,
  useClass: CreateBookingService,
};
