import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ResourcePortfolioItemEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { toPortfolioItemView, type PortfolioItemView } from '../../dto';
import { findOwnedResource } from '../../support/resource-lookup';
import { GetPortfolioApi } from './get-portfolio.api';

@Injectable()
export class GetPortfolioService extends GetPortfolioApi {
  constructor(
    @InjectRepository(ResourcePortfolioItemEntity)
    private readonly items: Repository<ResourcePortfolioItemEntity>,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    resourceId: string,
  ): Promise<PortfolioItemView[]> {
    const resource = await findOwnedResource(
      this.items.manager,
      actor.businessId,
      resourceId,
    );
    const rows = await this.items.find({
      where: { resource_id: resource.id },
      order: { sort_order: 'ASC' },
    });

    return rows.map(toPortfolioItemView);
  }
}
