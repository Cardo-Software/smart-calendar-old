import type { Provider } from '@nestjs/common';

import { AskBookingAssistantApi } from './ask-booking-assistant.api';
import { AskBookingAssistantService } from './ask-booking-assistant.service';

export * from './ask-booking-assistant.api';

export const AskBookingAssistantProvider: Provider = {
  provide: AskBookingAssistantApi,
  useClass: AskBookingAssistantService,
};
