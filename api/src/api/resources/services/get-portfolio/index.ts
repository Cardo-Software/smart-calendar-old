import type { Provider } from '@nestjs/common';

import { GetPortfolioApi } from './get-portfolio.api';
import { GetPortfolioService } from './get-portfolio.service';

export * from './get-portfolio.api';

export const GetPortfolioProvider: Provider = {
  provide: GetPortfolioApi,
  useClass: GetPortfolioService,
};
