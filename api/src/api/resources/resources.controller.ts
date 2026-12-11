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
  CreateResourceDto,
  ReplacePortfolioDto,
  ReplaceResourceServicesDto,
  ReplaceScheduleDto,
  UpdateResourceDto,
  type PortfolioItemView,
  type ResourceDetailView,
  type ResourceView,
  type ScheduleEntryView,
} from './dto';
import { ArchiveResourceApi } from './services/archive-resource';
import { CreateResourceApi } from './services/create-resource';
import { GetPortfolioApi } from './services/get-portfolio';
import { GetResourceApi } from './services/get-resource';
import { ListResourcesApi } from './services/list-resources';
import { ReplacePortfolioApi } from './services/replace-portfolio';
import { ReplaceScheduleApi } from './services/replace-schedule';
import { ReplaceResourceServicesApi } from './services/replace-services';
import { UpdateResourceApi } from './services/update-resource';

/** Recursos (profesionales, mesas, salas) del negocio del actor. */
@Controller('resources')
export class ResourcesController {
  constructor(
    private readonly listApi: ListResourcesApi,
    private readonly getApi: GetResourceApi,
    private readonly createApi: CreateResourceApi,
    private readonly updateApi: UpdateResourceApi,
    private readonly archiveApi: ArchiveResourceApi,
    private readonly replaceScheduleApi: ReplaceScheduleApi,
    private readonly replaceServicesApi: ReplaceResourceServicesApi,
    private readonly getPortfolioApi: GetPortfolioApi,
    private readonly replacePortfolioApi: ReplacePortfolioApi,
  ) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  list(@CurrentActor() actor: RequestActor): Promise<ResourceView[]> {
    return this.listApi.execute(actor);
  }

  @Get(':resourceId')
  @Roles('OWNER', 'STAFF')
  detail(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
  ): Promise<ResourceDetailView> {
    return this.getApi.execute(actor, resourceId);
  }

  @Post()
  @Roles('OWNER')
  @NotifyClients('resources')
  create(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateResourceDto,
  ): Promise<ResourceView> {
    return this.createApi.execute(actor, dto);
  }

  @Patch(':resourceId')
  @Roles('OWNER')
  @NotifyClients('resources')
  update(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Body() dto: UpdateResourceDto,
  ): Promise<ResourceView> {
    return this.updateApi.execute(actor, resourceId, dto);
  }

  @Delete(':resourceId')
  @Roles('OWNER')
  @NotifyClients('resources')
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
  ): Promise<void> {
    return this.archiveApi.execute(actor, resourceId);
  }

  @Patch(':resourceId/schedule')
  @Roles('OWNER')
  @NotifyClients('resources')
  replaceSchedule(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Body() dto: ReplaceScheduleDto,
  ): Promise<ScheduleEntryView[]> {
    return this.replaceScheduleApi.execute(actor, resourceId, dto);
  }

  @Patch(':resourceId/services')
  @Roles('OWNER')
  @NotifyClients('resources')
  replaceServices(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Body() dto: ReplaceResourceServicesDto,
  ): Promise<string[]> {
    return this.replaceServicesApi.execute(actor, resourceId, dto);
  }

  @Get(':resourceId/portfolio')
  @Roles('OWNER', 'STAFF')
  portfolio(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
  ): Promise<PortfolioItemView[]> {
    return this.getPortfolioApi.execute(actor, resourceId);
  }

  @Patch(':resourceId/portfolio')
  @Roles('OWNER')
  @NotifyClients('resources')
  replacePortfolio(
    @CurrentActor() actor: RequestActor,
    @Param('resourceId', ParseUUIDPipe) resourceId: string,
    @Body() dto: ReplacePortfolioDto,
  ): Promise<PortfolioItemView[]> {
    return this.replacePortfolioApi.execute(actor, resourceId, dto);
  }
}
