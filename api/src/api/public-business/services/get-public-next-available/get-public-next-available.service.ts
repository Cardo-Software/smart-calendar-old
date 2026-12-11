import { Injectable } from '@nestjs/common';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  GetNextAvailableSlotApi,
  type NextAvailableSlotView,
} from '../../../availability';
import { resolveBusiness } from '../../support/resolve-business';
import { GetPublicNextAvailableApi } from './get-public-next-available.api';

@Injectable()
export class GetPublicNextAvailableService extends GetPublicNextAvailableApi {
  constructor(
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly nextAvailable: GetNextAvailableSlotApi,
  ) {
    super();
  }

  async execute(
    slug: string,
    resourceId: string,
    serviceId?: string,
  ): Promise<NextAvailableSlotView | null> {
    const business = await resolveBusiness(this.businesses, slug);

    return this.nextAvailable.execute({
      businessId: business.id,
      resourceId,
      serviceId,
    });
  }
}
