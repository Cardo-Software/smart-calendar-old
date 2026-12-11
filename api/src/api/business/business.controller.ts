import { Body, Controller, Get, Patch, Put } from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import { NotifyClients } from '../common';
import {
  ReplaceOpeningHoursDto,
  UpdateBusinessDto,
  type BusinessView,
  type OpeningHoursView,
} from './dto';
import { GetBusinessApi } from './services/get-business';
import { GetOpeningHoursApi } from './services/get-opening-hours';
import { ReplaceOpeningHoursApi } from './services/replace-opening-hours';
import { UpdateBusinessApi } from './services/update-business';

/** El negocio del actor. No hay `:id`: el tenant sale del token. */
@Controller('business')
export class BusinessController {
  constructor(
    private readonly getApi: GetBusinessApi,
    private readonly updateApi: UpdateBusinessApi,
    private readonly getOpeningHoursApi: GetOpeningHoursApi,
    private readonly replaceOpeningHoursApi: ReplaceOpeningHoursApi,
  ) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  get(@CurrentActor() actor: RequestActor): Promise<BusinessView> {
    return this.getApi.execute(actor);
  }

  @Patch()
  @Roles('OWNER')
  @NotifyClients('profile')
  update(
    @CurrentActor() actor: RequestActor,
    @Body() dto: UpdateBusinessDto,
  ): Promise<BusinessView> {
    return this.updateApi.execute(actor, dto);
  }

  /** El horario del restaurante: apertura, cierre y qué días abre. */
  @Get('opening-hours')
  @Roles('OWNER', 'STAFF')
  openingHours(@CurrentActor() actor: RequestActor): Promise<OpeningHoursView> {
    return this.getOpeningHoursApi.execute(actor);
  }

  @Put('opening-hours')
  @Roles('OWNER')
  @NotifyClients('resources')
  replaceOpeningHours(
    @CurrentActor() actor: RequestActor,
    @Body() dto: ReplaceOpeningHoursDto,
  ): Promise<OpeningHoursView> {
    return this.replaceOpeningHoursApi.execute(actor, dto);
  }
}
