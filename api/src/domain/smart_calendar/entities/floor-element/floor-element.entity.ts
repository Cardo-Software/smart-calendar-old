import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import {
  FLOOR_ELEMENT_KINDS,
  type FloorElementKind,
  type IFloorElement,
} from './floor-element.interface';

@Entity({ name: 'floor_element' })
@Index('ix_floor_element_business_zone', ['business_id', 'zone_id'])
export class FloorElementEntity implements IFloorElement {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'zone_id', type: 'char', length: 36, nullable: true })
  zone_id!: string | null;

  @Column({ name: 'kind', type: 'enum', enum: FLOOR_ELEMENT_KINDS })
  kind!: FloorElementKind;

  @Column({ name: 'label', type: 'varchar', length: 40, nullable: true })
  label!: string | null;

  @Column({ name: 'x', type: 'tinyint', unsigned: true })
  x!: number;

  @Column({ name: 'y', type: 'tinyint', unsigned: true })
  y!: number;

  @Column({ name: 'w', type: 'tinyint', unsigned: true })
  w!: number;

  @Column({ name: 'h', type: 'tinyint', unsigned: true })
  h!: number;

  @Column({ name: 'rotation', type: 'smallint', unsigned: true, default: 0 })
  rotation!: number;

  @Column({
    name: 'created_at',
    type: 'datetime',
    precision: 3,
    insert: false,
    update: false,
    transformer: UtcDateTimeTransformer,
  })
  created_at!: Date;
}
