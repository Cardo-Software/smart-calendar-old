import type { Provider } from '@nestjs/common';

import { ReplacePortfolioApi } from './replace-portfolio.api';
import { ReplacePortfolioService } from './replace-portfolio.service';

export * from './replace-portfolio.api';

export const ReplacePortfolioProvider: Provider = {
  provide: ReplacePortfolioApi,
  useClass: ReplacePortfolioService,
};
