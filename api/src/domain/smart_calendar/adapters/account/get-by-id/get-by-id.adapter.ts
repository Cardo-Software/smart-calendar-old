import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AccountEntity } from '../../../entities';
import type { AccountRecord } from '../account.record';
import {
  GetAccountByIdAdapterApi,
  GetAccountByIdQuery,
} from './get-by-id.adapter.api';

@Injectable()
export class GetAccountByIdAdapter extends GetAccountByIdAdapterApi {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
  ) {
    super();
  }

  async execute({ id }: GetAccountByIdQuery): Promise<AccountRecord | null> {
    const entity = await this.accounts.findOne({
      where: { id },
      select: ['id', 'business_id', 'email', 'name', 'role', 'password_hash'],
    });

    if (!entity) {
      return null;
    }

    return {
      id: entity.id,
      businessId: entity.business_id,
      email: entity.email,
      name: entity.name,
      role: entity.role,
      hasPassword: entity.password_hash !== null,
    };
  }
}
