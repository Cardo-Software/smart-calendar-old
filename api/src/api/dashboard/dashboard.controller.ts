import { Controller, Get, Query } from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { SummaryQuery, type DashboardSummaryView } from './dto';
import { GetDashboardSummaryApi } from './services/get-summary';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly summaryApi: GetDashboardSummaryApi) {}

  @Get('summary')
  @Roles('OWNER', 'STAFF')
  summary(
    @CurrentActor() actor: RequestActor,
    @Query() query: SummaryQuery,
  ): Promise<DashboardSummaryView> {
    return this.summaryApi.execute(actor, query);
  }
}
