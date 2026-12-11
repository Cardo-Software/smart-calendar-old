import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AccountEntity } from '../../../entities';
import type { AccountCredentialsRecord } from '../account.record';
import {
  GetAccountByEmailAdapterApi,
  GetAccountByEmailQuery,
} from './get-by-email.adapter.api';

@Injectable()
export class GetAccountByEmailAdapter extends GetAccountByEmailAdapterApi {
  constructor(
    @InjectRepository(AccountEntity)
    private readonly accounts: Repository<AccountEntity>,
  ) {
    super();
  }

  async execute({
    email,
  }: GetAccountByEmailQuery): Promise<AccountCredentialsRecord | null> {
    const entity = await this.accounts.findOne({ where: { email } });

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
      passwordHash: entity.password_hash,
      emailVerified: entity.email_verified_at !== null,
    };
  }
}
