import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, IsNull, Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import { ClientAssistantMessageEntity } from '../../../../domain/smart_calendar/entities';
import { ClaudeService } from '../../../../providers/claude';
import { ClockService } from '../../../../providers/clock';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import type { BookingAssistantView } from '../../dto';
import {
  MONTHLY_ASSISTANT_MESSAGES,
  periodOf,
} from '../../support/booking-assistant-limits';
import { toExchangeView } from '../../support/exchange-view';
import { GetBookingAssistantApi } from './get-booking-assistant.api';

@Injectable()
export class GetBookingAssistantService extends GetBookingAssistantApi {
  constructor(
    @InjectRepository(ClientAssistantMessageEntity)
    private readonly messages: Repository<ClientAssistantMessageEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
    private readonly claude: ClaudeService,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(actor: RequestActor): Promise<BookingAssistantView> {
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    const period = periodOf(this.clock.currentDayIn(business.timezone));
    const scope = {
      business_id: actor.businessId,
      client_id: actor.id,
      period,
    };
    const [used, answered] = await Promise.all([
      this.messages.count({ where: scope }),
      this.messages.find({
        where: { ...scope, reply: Not(IsNull()) },
        order: { created_at: 'ASC' },
      }),
    ]);

    return {
      available: this.claude.available,
      limit: MONTHLY_ASSISTANT_MESSAGES,
      remaining: Math.max(0, MONTHLY_ASSISTANT_MESSAGES - used),
      exchanges: answered.map(toExchangeView),
    };
  }
}
