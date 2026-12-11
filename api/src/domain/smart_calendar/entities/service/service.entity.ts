import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import {
  DecimalNumberTransformer,
  UtcDateTimeTransformer,
} from '../../../common/transformers';
import type { IService } from './service.interface';

@Entity({ name: 'service' })
@Index('uq_service_business_name', ['business_id', 'name'], { unique: true })
@Index('ix_service_business_archived', ['business_id', 'archived_at'])
export class ServiceEntity implements IService {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'duration_minutes', type: 'smallint', unsigned: true })
  duration_minutes!: number;

  @Column({
    name: 'price',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: DecimalNumberTransformer,
  })
  price!: number | null;

  @Column({
    name: 'loyalty_visits',
    type: 'tinyint',
    unsigned: true,
    nullable: true,
  })
  loyalty_visits!: number | null;

  @Column({
    name: 'loyalty_since',
    type: 'datetime',
    precision: 0,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  loyalty_since!: Date | null;

  @Column({
    name: 'archived_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  archived_at!: Date | null;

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
