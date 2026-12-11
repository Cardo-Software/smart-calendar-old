import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { BusinessEntity } from '../../../entities';
import { toBusinessRecord } from '../business.mapper';
import type { BusinessRecord } from '../business.record';
import {
  GetBusinessByIdAdapterApi,
  GetBusinessByIdQuery,
} from './get-by-id.adapter.api';

@Injectable()
export class GetBusinessByIdAdapter extends GetBusinessByIdAdapterApi {
  constructor(
    @InjectRepository(BusinessEntity)
    private readonly businesses: Repository<BusinessEntity>,
  ) {
    super();
  }

  async execute({ id }: GetBusinessByIdQuery): Promise<BusinessRecord | null> {
    const entity = await this.businesses.findOne({ where: { id } });

    return entity ? toBusinessRecord(entity) : null;
  }
}
