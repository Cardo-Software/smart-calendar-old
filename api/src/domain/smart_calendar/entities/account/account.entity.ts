import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import {
  ACCOUNT_ROLES,
  type AccountRole,
  type IAccount,
} from './account.interface';

@Entity({ name: 'account' })
export class AccountEntity implements IAccount {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index('ix_account_business')
  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'email', type: 'varchar', length: 255, unique: true })
  email!: string;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  password_hash!: string | null;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'role', type: 'enum', enum: ACCOUNT_ROLES })
  role!: AccountRole;

  @Column({
    name: 'email_verified_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  email_verified_at!: Date | null;

  @Column({
    name: 'email_verification_sent_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  email_verification_sent_at!: Date | null;

  @Column({
    name: 'created_at',
    type: 'datetime',
    precision: 3,
    insert: false,
    update: false,
    transformer: UtcDateTimeTransformer,
  })
  created_at!: Date;

  @Column({
    name: 'updated_at',
    type: 'datetime',
    precision: 3,
    insert: false,
    update: false,
    transformer: UtcDateTimeTransformer,
  })
  updated_at!: Date;
}
