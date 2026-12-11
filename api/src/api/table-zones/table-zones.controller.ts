import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { NotifyClients } from '../common';
import {
  CreateTableZoneDto,
  UpdateTableZoneDto,
  type TableZoneView,
} from './dto';
import { CreateTableZoneApi } from './services/create-table-zone';
import { DeleteTableZoneApi } from './services/delete-table-zone';
import { ListTableZonesApi } from './services/list-table-zones';
import { UpdateTableZoneApi } from './services/update-table-zone';

/**
 * Zonas del restaurante (terraza, primer piso...). Se crean desde la ficha
 * de una mesa y cada una puede tener su propio horario.
 */
@Controller('table-zones')
export class TableZonesController {
  constructor(
    private readonly listApi: ListTableZonesApi,
    private readonly createApi: CreateTableZoneApi,
    private readonly updateApi: UpdateTableZoneApi,
    private readonly deleteApi: DeleteTableZoneApi,
  ) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  list(@CurrentActor() actor: RequestActor): Promise<TableZoneView[]> {
    return this.listApi.execute(actor);
  }

  @Post()
  @Roles('OWNER')
  @NotifyClients('resources')
  create(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateTableZoneDto,
  ): Promise<TableZoneView> {
    return this.createApi.execute(actor, dto);
  }

  @Patch(':zoneId')
  @Roles('OWNER')
  @NotifyClients('resources')
  update(
    @CurrentActor() actor: RequestActor,
    @Param('zoneId', ParseUUIDPipe) zoneId: string,
    @Body() dto: UpdateTableZoneDto,
  ): Promise<TableZoneView> {
    return this.updateApi.execute(actor, zoneId, dto);
  }

  @Delete(':zoneId')
  @Roles('OWNER')
  @NotifyClients('resources')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentActor() actor: RequestActor,
    @Param('zoneId', ParseUUIDPipe) zoneId: string,
  ): Promise<void> {
    return this.deleteApi.execute(actor, zoneId);
  }
}
