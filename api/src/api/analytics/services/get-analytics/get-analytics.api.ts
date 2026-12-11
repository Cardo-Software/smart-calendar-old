import type { RequestActor } from '../../../authentication';
import type { AnalyticsQuery, AnalyticsView } from '../../dto';

export abstract class GetAnalyticsApi {
  abstract execute(
    actor: RequestActor,
    query: AnalyticsQuery,
  ): Promise<AnalyticsView>;
}
