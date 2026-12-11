import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import type { IClient } from './client.interface';

@Entity({ name: 'client' })
@Index('uq_client_business_phone', ['business_id', 'phone'], { unique: true })
@Index('uq_client_business_email', ['business_id', 'email'], { unique: true })
@Index('ix_client_business_name', ['business_id', 'name'])
export class ClientEntity implements IClient {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'phone', type: 'varchar', length: 32 })
  phone!: string;

  @Column({ name: 'email', type: 'varchar', length: 255, nullable: true })
  email!: string | null;

  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  password_hash!: string | null;

  @Column({
    name: 'registered_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  registered_at!: Date | null;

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
    name: 'deleted_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  deleted_at!: Date | null;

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
