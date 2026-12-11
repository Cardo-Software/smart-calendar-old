import type { Provider } from '@nestjs/common';

import { ListRangeBookingsApi } from './list-range-bookings.api';
import { ListRangeBookingsService } from './list-range-bookings.service';

export * from './list-range-bookings.api';

export const ListRangeBookingsProvider: Provider = {
  provide: ListRangeBookingsApi,
  useClass: ListRangeBookingsService,
};
