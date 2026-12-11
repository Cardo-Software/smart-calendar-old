import { Controller, Get, Query } from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { AnalyticsQuery, type AnalyticsView } from './dto';
import { GetAnalyticsApi } from './services/get-analytics';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsApi: GetAnalyticsApi) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  get(
    @CurrentActor() actor: RequestActor,
    @Query() query: AnalyticsQuery,
  ): Promise<AnalyticsView> {
    return this.analyticsApi.execute(actor, query);
  }
}
