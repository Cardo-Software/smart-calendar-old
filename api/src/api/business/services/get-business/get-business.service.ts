import { Injectable } from '@nestjs/common';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import { toBusinessView, type BusinessView } from '../../dto';
import { GetBusinessApi } from './get-business.api';

@Injectable()
export class GetBusinessService extends GetBusinessApi {
  constructor(private readonly businesses: GetBusinessByIdAdapterApi) {
    super();
  }

  async execute(actor: RequestActor): Promise<BusinessView> {
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    return toBusinessView(business);
  }
}
