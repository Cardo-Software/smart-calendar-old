import { Injectable } from '@nestjs/common';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  GetAvailabilityApi,
  type AvailabilityQueryDto,
  type AvailabilityView,
} from '../../../availability';
import { resolveBusiness } from '../../support/resolve-business';
import { GetPublicAvailabilityApi } from './get-public-availability.api';

/** Traduce el slug al tenant y delega en el cálculo compartido. */
@Injectable()
export class GetPublicAvailabilityService extends GetPublicAvailabilityApi {
  constructor(
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly availability: GetAvailabilityApi,
  ) {
    super();
  }

  async execute(
    slug: string,
    resourceId: string,
    query: AvailabilityQueryDto,
  ): Promise<AvailabilityView> {
    const business = await resolveBusiness(this.businesses, slug);

    return this.availability.execute({
      businessId: business.id,
      resourceId,
      serviceId: query.serviceId,
      date: query.date,
      partySize: query.partySize,
    });
  }
}
