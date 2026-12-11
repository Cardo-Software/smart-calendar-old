import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';

import { CurrentActor, Roles, type RequestActor } from '../authentication';
import type { LoyaltyCardView } from './dto';
import { ListLoyaltyCardsApi } from './services/list-loyalty-cards';

/** Tarjetas de sellos: las del propio cliente y, para el negocio, las de cualquiera. */
@Controller()
export class LoyaltyController {
  constructor(private readonly listApi: ListLoyaltyCardsApi) {}

  @Get('me/loyalty')
  @Roles('CLIENT')
  mine(@CurrentActor() actor: RequestActor): Promise<LoyaltyCardView[]> {
    return this.listApi.execute(actor.businessId, actor.id);
  }

  @Get('clients/:clientId/loyalty')
  @Roles('OWNER', 'STAFF')
  ofClient(
    @CurrentActor() actor: RequestActor,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<LoyaltyCardView[]> {
    return this.listApi.execute(actor.businessId, clientId);
  }
}
