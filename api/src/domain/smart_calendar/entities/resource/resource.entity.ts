import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import {
  RESOURCE_KINDS,
  TABLE_SHAPES,
  type IResource,
  type ResourceKind,
  type TableShape,
} from './resource.interface';

@Entity({ name: 'resource' })
@Index('ix_resource_business_archived', ['business_id', 'archived_at'])
export class ResourceEntity implements IResource {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'kind', type: 'enum', enum: RESOURCE_KINDS })
  kind!: ResourceKind;

  @Column({ name: 'description', type: 'varchar', length: 160, nullable: true })
  description!: string | null;

  @Column({ name: 'zone_id', type: 'char', length: 36, nullable: true })
  zone_id!: string | null;

  @Column({ name: 'plan_x', type: 'tinyint', unsigned: true, nullable: true })
  plan_x!: number | null;

  @Column({ name: 'plan_y', type: 'tinyint', unsigned: true, nullable: true })
  plan_y!: number | null;

  @Column({ name: 'plan_w', type: 'tinyint', unsigned: true, nullable: true })
  plan_w!: number | null;

  @Column({ name: 'plan_h', type: 'tinyint', unsigned: true, nullable: true })
  plan_h!: number | null;

  @Column({
    name: 'plan_rotation',
    type: 'smallint',
    unsigned: true,
    nullable: true,
  })
  plan_rotation!: number | null;

  @Column({
    name: 'plan_shape',
    type: 'enum',
    enum: TABLE_SHAPES,
    nullable: true,
  })
  plan_shape!: TableShape | null;

  @Column({ name: 'photo', type: 'longtext', nullable: true })
  photo!: string | null;

  @Column({
    name: 'capacity',
    type: 'smallint',
    unsigned: true,
    nullable: true,
  })
  capacity!: number | null;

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
