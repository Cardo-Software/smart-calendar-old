import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { AssistantRateLimit, NotifyClients } from '../common';
import {
  DesignFloorPlanDto,
  RenameFloorPlanDto,
  ReplaceFloorPlanDto,
  type FloorPlanAssistantView,
  type FloorPlanView,
} from './dto';
import { DesignFloorPlanApi } from './services/design-floor-plan';
import { ListFloorPlansApi } from './services/list-floor-plans';
import { RenameFloorPlanApi } from './services/rename-floor-plan';
import { ReplaceFloorPlanApi } from './services/replace-floor-plan';

/**
 * Plano del restaurante: un lienzo por zona y uno del negocio (`main`) para
 * las mesas sin zona. Se guarda un lienzo completo a la vez.
 */
@Controller('floor-plans')
export class FloorPlansController {
  constructor(
    private readonly listApi: ListFloorPlansApi,
    private readonly replaceApi: ReplaceFloorPlanApi,
    private readonly renameApi: RenameFloorPlanApi,
    private readonly designApi: DesignFloorPlanApi,
  ) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  list(@CurrentActor() actor: RequestActor): Promise<FloorPlanView[]> {
    return this.listApi.execute(actor);
  }

  /** `planId` es `main` o el id de una zona; otro valor responde 404. */
  @Put(':planId')
  @Roles('OWNER')
  @NotifyClients('resources')
  replace(
    @CurrentActor() actor: RequestActor,
    @Param('planId') planId: string,
    @Body() dto: ReplaceFloorPlanDto,
  ): Promise<FloorPlanView> {
    return this.replaceApi.execute(actor, planId, dto);
  }

  /** Cambia el nombre del plano: el del principal o el de su zona. */
  @Patch(':planId')
  @Roles('OWNER')
  @NotifyClients('resources')
  rename(
    @CurrentActor() actor: RequestActor,
    @Param('planId') planId: string,
    @Body() dto: RenameFloorPlanDto,
  ): Promise<FloorPlanView> {
    return this.renameApi.execute(actor, planId, dto.name ?? null);
  }

  /**
   * Un turno del asistente (Claude) que diseña el plano a partir de lo que
   * describe el dueño. Responde una pregunta o una propuesta; no guarda nada.
   */
  @Post(':planId/assistant')
  @HttpCode(HttpStatus.OK)
  @Roles('OWNER')
  @AssistantRateLimit()
  design(
    @CurrentActor() actor: RequestActor,
    @Param('planId') planId: string,
    @Body() dto: DesignFloorPlanDto,
  ): Promise<FloorPlanAssistantView> {
    return this.designApi.execute(actor, planId, dto);
  }
}
