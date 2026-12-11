import type { PortfolioItemView } from '../../../resources/dto';

export abstract class GetPublicPortfolioApi {
  abstract execute(
    slug: string,
    resourceId: string,
  ): Promise<PortfolioItemView[]>;
}
