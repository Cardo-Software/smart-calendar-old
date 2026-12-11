import { Injectable } from '@nestjs/common';
import type { Observable } from 'rxjs';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  BusinessChangesService,
  type BusinessChangeTopic,
} from '../../../../providers/business-changes';
import { resolveBusiness } from '../../support/resolve-business';
import { WatchPublicBusinessApi } from './watch-public-business.api';

@Injectable()
export class WatchPublicBusinessService extends WatchPublicBusinessApi {
  constructor(
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly changes: BusinessChangesService,
  ) {
    super();
  }

  async execute(slug: string): Promise<Observable<BusinessChangeTopic>> {
    const business = await resolveBusiness(this.businesses, slug);

    return this.changes.of(business.id);
  }
}
