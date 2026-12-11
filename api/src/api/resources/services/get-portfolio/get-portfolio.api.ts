import type { RequestActor } from '../../../authentication';
import type { PortfolioItemView } from '../../dto';

export abstract class GetPortfolioApi {
  abstract execute(
    actor: RequestActor,
    resourceId: string,
  ): Promise<PortfolioItemView[]>;
}
