import { Module } from '@nestjs/common';

import { FloorPlansController } from './floor-plans.controller';
import {
  DesignFloorPlanProvider,
  ListFloorPlansProvider,
  RenameFloorPlanProvider,
  ReplaceFloorPlanProvider,
} from './services';

@Module({
  controllers: [FloorPlansController],
  providers: [
    ListFloorPlansProvider,
    ReplaceFloorPlanProvider,
    RenameFloorPlanProvider,
    DesignFloorPlanProvider,
  ],
})
export class FloorPlansModule {}
