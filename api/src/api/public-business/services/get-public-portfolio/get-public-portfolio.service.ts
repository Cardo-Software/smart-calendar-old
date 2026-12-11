import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ResourceEntity,
  ResourcePortfolioItemEntity,
} from '../../../../domain/smart_calendar/entities';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import {
  toPortfolioItemView,
  type PortfolioItemView,
} from '../../../resources/dto';
import { resolveBusiness } from '../../support/resolve-business';
import { GetPublicPortfolioApi } from './get-public-portfolio.api';

@Injectable()
export class GetPublicPortfolioService extends GetPublicPortfolioApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    @InjectRepository(ResourcePortfolioItemEntity)
    private readonly items: Repository<ResourcePortfolioItemEntity>,
    private readonly businesses: GetBusinessBySlugAdapterApi,
  ) {
    super();
  }

  async execute(
    slug: string,
    resourceId: string,
  ): Promise<PortfolioItemView[]> {
    const business = await resolveBusiness(this.businesses, slug);
    const exists = await this.resources.existsBy({
      id: resourceId,
      business_id: business.id,
      archived_at: IsNull(),
    });

    if (!exists) {
      throw new ResourceNotFoundException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'El recurso no existe.',
        { resourceId },
      );
    }

    const rows = await this.items.find({
      where: { resource_id: resourceId },
      order: { sort_order: 'ASC' },
    });

    return rows.map(toPortfolioItemView);
  }
}
