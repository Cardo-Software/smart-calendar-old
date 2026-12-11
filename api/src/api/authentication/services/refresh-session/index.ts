import type { Provider } from '@nestjs/common';

import { RefreshSessionApi } from './refresh-session.api';
import { RefreshSessionService } from './refresh-session.service';

export * from './refresh-session.api';

export const RefreshSessionProvider: Provider = {
  provide: RefreshSessionApi,
  useClass: RefreshSessionService,
};
