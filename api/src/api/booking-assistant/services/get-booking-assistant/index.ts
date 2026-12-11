import type { Provider } from '@nestjs/common';

import { GetBookingAssistantApi } from './get-booking-assistant.api';
import { GetBookingAssistantService } from './get-booking-assistant.service';

export * from './get-booking-assistant.api';

export const GetBookingAssistantProvider: Provider = {
  provide: GetBookingAssistantApi,
  useClass: GetBookingAssistantService,
};
