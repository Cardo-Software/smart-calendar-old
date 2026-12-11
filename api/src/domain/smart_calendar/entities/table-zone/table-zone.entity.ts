import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import type { ITableZone } from './table-zone.interface';

@Entity({ name: 'table_zone' })
@Index('uq_table_zone_business_name', ['business_id', 'name'], {
  unique: true,
})
export class TableZoneEntity implements ITableZone {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'name', type: 'varchar', length: 60 })
  name!: string;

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
