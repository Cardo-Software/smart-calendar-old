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
import { CreateServiceDto, UpdateServiceDto, type ServiceView } from './dto';
import { ArchiveServiceApi } from './services/archive-service';
import { CreateServiceApi } from './services/create-service';
import { ListServicesApi } from './services/list-services';
import { UpdateServiceApi } from './services/update-service';

/** Catálogo de servicios del negocio del actor. */
@Controller('services')
export class ServicesController {
  constructor(
    private readonly listApi: ListServicesApi,
    private readonly createApi: CreateServiceApi,
    private readonly updateApi: UpdateServiceApi,
    private readonly archiveApi: ArchiveServiceApi,
  ) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  list(@CurrentActor() actor: RequestActor): Promise<ServiceView[]> {
    return this.listApi.execute(actor);
  }

  @Post()
  @Roles('OWNER')
  @NotifyClients('services')
  create(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateServiceDto,
  ): Promise<ServiceView> {
    return this.createApi.execute(actor, dto);
  }

  @Patch(':serviceId')
  @Roles('OWNER')
  @NotifyClients('services')
  update(
    @CurrentActor() actor: RequestActor,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<ServiceView> {
    return this.updateApi.execute(actor, serviceId, dto);
  }

  @Delete(':serviceId')
  @Roles('OWNER')
  @NotifyClients('services')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(
    @CurrentActor() actor: RequestActor,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
  ): Promise<void> {
    return this.archiveApi.execute(actor, serviceId);
  }
}
