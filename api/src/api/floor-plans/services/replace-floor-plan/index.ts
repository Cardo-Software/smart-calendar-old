import type { Provider } from '@nestjs/common';

import { ReplaceFloorPlanApi } from './replace-floor-plan.api';
import { ReplaceFloorPlanService } from './replace-floor-plan.service';

export * from './replace-floor-plan.api';

export const ReplaceFloorPlanProvider: Provider = {
  provide: ReplaceFloorPlanApi,
  useClass: ReplaceFloorPlanService,
};
