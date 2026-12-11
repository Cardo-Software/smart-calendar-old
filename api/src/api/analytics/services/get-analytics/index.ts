import type { Provider } from '@nestjs/common';

import { GetAnalyticsApi } from './get-analytics.api';
import { GetAnalyticsService } from './get-analytics.service';

export * from './get-analytics.api';

export const GetAnalyticsProvider: Provider = {
  provide: GetAnalyticsApi,
  useClass: GetAnalyticsService,
};
