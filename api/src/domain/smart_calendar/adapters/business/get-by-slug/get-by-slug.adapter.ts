import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BusinessEntity } from '../../../entities';
import { toBusinessRecord } from '../business.mapper';
import type { BusinessRecord } from '../business.record';
import {
  GetBusinessBySlugAdapterApi,
  GetBusinessBySlugQuery,
} from './get-by-slug.adapter.api';

@Injectable()
export class GetBusinessBySlugAdapter extends GetBusinessBySlugAdapterApi {
  constructor(
    @InjectRepository(BusinessEntity)
    private readonly businesses: Repository<BusinessEntity>,
  ) {
    super();
  }

  async execute({
    slug,
  }: GetBusinessBySlugQuery): Promise<BusinessRecord | null> {
    const entity = await this.businesses.findOne({ where: { slug } });

    return entity ? toBusinessRecord(entity) : null;
  }
}
