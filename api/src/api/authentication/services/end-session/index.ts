import type { Provider } from '@nestjs/common';

import { EndSessionApi } from './end-session.api';
import { EndSessionService } from './end-session.service';

export * from './end-session.api';

export const EndSessionProvider: Provider = {
  provide: EndSessionApi,
  useClass: EndSessionService,
};
