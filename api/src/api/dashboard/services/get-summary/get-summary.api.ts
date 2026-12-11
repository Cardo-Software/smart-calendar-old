import type { RequestActor } from '../../../authentication';
import type { DashboardSummaryView, SummaryQuery } from '../../dto';

export abstract class GetDashboardSummaryApi {
  abstract execute(
    actor: RequestActor,
    query: SummaryQuery,
  ): Promise<DashboardSummaryView>;
}
