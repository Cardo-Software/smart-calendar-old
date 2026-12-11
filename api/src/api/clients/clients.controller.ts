import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import type { Paginated } from '../common/envelope';
import {
  ListClientsQuery,
  type ClientDetailView,
  type ClientView,
} from './dto';
import { GetClientApi } from './services/get-client';
import { ListClientsApi } from './services/list-clients';

/**
 * Clientes del negocio del actor. Sólo lectura: las fichas nacen cuando el
 * cliente se registra en la página pública, nunca desde el panel, para que
 * nadie pueda apropiarse de un historial conociendo un teléfono.
 */
@Controller('clients')
export class ClientsController {
  constructor(
    private readonly listApi: ListClientsApi,
    private readonly getApi: GetClientApi,
  ) {}

  @Get()
  @Roles('OWNER', 'STAFF')
  list(
    @CurrentActor() actor: RequestActor,
    @Query() query: ListClientsQuery,
  ): Promise<Paginated<ClientView>> {
    return this.listApi.execute(actor, query);
  }

  @Get(':clientId')
  @Roles('OWNER', 'STAFF')
  detail(
    @CurrentActor() actor: RequestActor,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<ClientDetailView> {
    return this.getApi.execute(actor, clientId);
  }
}
