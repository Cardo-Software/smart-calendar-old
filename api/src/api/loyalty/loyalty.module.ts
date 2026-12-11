import { Module } from '@nestjs/common';

import { LoyaltyController } from './loyalty.controller';
import { ListLoyaltyCardsProvider } from './services/list-loyalty-cards';

@Module({
  controllers: [LoyaltyController],
  providers: [ListLoyaltyCardsProvider],
})
export class LoyaltyModule {}
