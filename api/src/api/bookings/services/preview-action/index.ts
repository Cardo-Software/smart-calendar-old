import type { Provider } from '@nestjs/common';

import { PreviewBookingActionApi } from './preview-action.api';
import { PreviewBookingActionService } from './preview-action.service';

export * from './preview-action.api';

export const PreviewBookingActionProvider: Provider = {
  provide: PreviewBookingActionApi,
  useClass: PreviewBookingActionService,
};
