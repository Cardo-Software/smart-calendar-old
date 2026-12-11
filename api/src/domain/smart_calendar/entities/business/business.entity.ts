import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

import {
  BooleanTinyintTransformer,
  UtcDateTimeTransformer,
} from '../../../common/transformers';
import {
  BUSINESS_TYPES,
  type BusinessType,
  type IBusiness,
} from './business.interface';

@Entity({ name: 'business' })
export class BusinessEntity implements IBusiness {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'slug', type: 'varchar', length: 60, unique: true })
  slug!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'type', type: 'enum', enum: BUSINESS_TYPES })
  type!: BusinessType;

  @Column({ name: 'timezone', type: 'varchar', length: 64 })
  timezone!: string;

  @Column({ name: 'address', type: 'varchar', length: 255, nullable: true })
  address!: string | null;

  @Column({ name: 'phone', type: 'varchar', length: 32, nullable: true })
  phone!: string | null;

  @Column({
    name: 'contact_email',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  contact_email!: string | null;

  @Column({ name: 'photo', type: 'longtext', nullable: true })
  photo!: string | null;

  @Column({ name: 'headline', type: 'varchar', length: 120, nullable: true })
  headline!: string | null;

  @Column({ name: 'description', type: 'varchar', length: 500, nullable: true })
  description!: string | null;

  @Column({
    name: 'google_review_url',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  google_review_url!: string | null;

  @Column({
    name: 'reminders_enabled',
    type: 'tinyint',
    width: 1,
    transformer: BooleanTinyintTransformer,
  })
  reminders_enabled!: boolean;

  @Column({ name: 'reminder_hours_before', type: 'smallint', unsigned: true })
  reminder_hours_before!: number;

  @Column({
    name: 'opens_minute',
    type: 'smallint',
    unsigned: true,
    nullable: true,
  })
  opens_minute!: number | null;

  @Column({
    name: 'closes_minute',
    type: 'smallint',
    unsigned: true,
    nullable: true,
  })
  closes_minute!: number | null;

  @Column({
    name: 'open_weekdays',
    type: 'tinyint',
    unsigned: true,
    nullable: true,
  })
  open_weekdays!: number | null;

  @Column({
    name: 'plan_cols',
    type: 'tinyint',
    unsigned: true,
    nullable: true,
  })
  plan_cols!: number | null;

  @Column({
    name: 'plan_rows',
    type: 'tinyint',
    unsigned: true,
    nullable: true,
  })
  plan_rows!: number | null;

  @Column({ name: 'plan_name', type: 'varchar', length: 60, nullable: true })
  plan_name!: string | null;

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
