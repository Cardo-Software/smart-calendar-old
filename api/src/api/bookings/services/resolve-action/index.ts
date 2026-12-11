import type { Provider } from '@nestjs/common';

import { ResolveBookingActionApi } from './resolve-action.api';
import { ResolveBookingActionService } from './resolve-action.service';

export * from './resolve-action.api';

export const ResolveBookingActionProvider: Provider = {
  provide: ResolveBookingActionApi,
  useClass: ResolveBookingActionService,
};
