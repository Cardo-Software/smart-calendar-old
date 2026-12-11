import { Module } from '@nestjs/common';

import {
  CreateTableZoneProvider,
  DeleteTableZoneProvider,
  ListTableZonesProvider,
  UpdateTableZoneProvider,
} from './services';
import { TableZonesController } from './table-zones.controller';

@Module({
  controllers: [TableZonesController],
  providers: [
    ListTableZonesProvider,
    CreateTableZoneProvider,
    UpdateTableZoneProvider,
    DeleteTableZoneProvider,
  ],
})
export class TableZonesModule {}
