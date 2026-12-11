import type { Provider } from '@nestjs/common';

import { GetPublicPortfolioApi } from './get-public-portfolio.api';
import { GetPublicPortfolioService } from './get-public-portfolio.service';

export * from './get-public-portfolio.api';

export const GetPublicPortfolioProvider: Provider = {
  provide: GetPublicPortfolioApi,
  useClass: GetPublicPortfolioService,
};
