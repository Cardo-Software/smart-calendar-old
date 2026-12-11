import type { Provider } from '@nestjs/common';

import { GetPublicFloorPlanApi } from './get-public-floor-plan.api';
import { GetPublicFloorPlanService } from './get-public-floor-plan.service';

export * from './get-public-floor-plan.api';

export const GetPublicFloorPlanProvider: Provider = {
  provide: GetPublicFloorPlanApi,
  useClass: GetPublicFloorPlanService,
};
