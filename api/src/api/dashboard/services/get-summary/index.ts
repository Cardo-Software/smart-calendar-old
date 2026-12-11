import type { Provider } from '@nestjs/common';

import { GetDashboardSummaryApi } from './get-summary.api';
import { GetDashboardSummaryService } from './get-summary.service';

export * from './get-summary.api';

export const GetDashboardSummaryProvider: Provider = {
  provide: GetDashboardSummaryApi,
  useClass: GetDashboardSummaryService,
};
