import type { RequestActor } from '../../../authentication';
import type { PortfolioItemView, ReplacePortfolioDto } from '../../dto';

export type ReplacePortfolioCommand = ReplacePortfolioDto;

/** Sustituye el portafolio completo; el orden del array define `sort_order`. */
export abstract class ReplacePortfolioApi {
  abstract execute(
    actor: RequestActor,
    resourceId: string,
    command: ReplacePortfolioCommand,
  ): Promise<PortfolioItemView[]>;
}
