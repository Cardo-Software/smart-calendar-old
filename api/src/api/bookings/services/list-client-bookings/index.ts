import type { Provider } from '@nestjs/common';

import { ListClientBookingsApi } from './list-client-bookings.api';
import { ListClientBookingsService } from './list-client-bookings.service';

export * from './list-client-bookings.api';

export const ListClientBookingsProvider: Provider = {
  provide: ListClientBookingsApi,
  useClass: ListClientBookingsService,
};
