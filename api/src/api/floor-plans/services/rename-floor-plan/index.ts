import type { Provider } from '@nestjs/common';

import { RenameFloorPlanApi } from './rename-floor-plan.api';
import { RenameFloorPlanService } from './rename-floor-plan.service';

export * from './rename-floor-plan.api';

export const RenameFloorPlanProvider: Provider = {
  provide: RenameFloorPlanApi,
  useClass: RenameFloorPlanService,
};
