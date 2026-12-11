import type { LoyaltyCardView } from '../../dto';

/** Las tarjetas de sellos de un cliente del negocio. */
export abstract class ListLoyaltyCardsApi {
  abstract execute(
    businessId: string,
    clientId: string,
  ): Promise<LoyaltyCardView[]>;
}
