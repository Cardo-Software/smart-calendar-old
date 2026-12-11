import type { Provider } from '@nestjs/common';

import { ListLoyaltyCardsApi } from './list-loyalty-cards.api';
import { ListLoyaltyCardsService } from './list-loyalty-cards.service';

export * from './list-loyalty-cards.api';

export const ListLoyaltyCardsProvider: Provider = {
  provide: ListLoyaltyCardsApi,
  useClass: ListLoyaltyCardsService,
};
