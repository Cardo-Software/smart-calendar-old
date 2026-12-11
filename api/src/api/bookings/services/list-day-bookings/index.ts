import type { Provider } from '@nestjs/common';

import { ListDayBookingsApi } from './list-day-bookings.api';
import { ListDayBookingsService } from './list-day-bookings.service';

export * from './list-day-bookings.api';

export const ListDayBookingsProvider: Provider = {
  provide: ListDayBookingsApi,
  useClass: ListDayBookingsService,
};
