import type { Provider } from '@nestjs/common';

import { DesignFloorPlanApi } from './design-floor-plan.api';
import { DesignFloorPlanService } from './design-floor-plan.service';

export * from './design-floor-plan.api';

export const DesignFloorPlanProvider: Provider = {
  provide: DesignFloorPlanApi,
  useClass: DesignFloorPlanService,
};
