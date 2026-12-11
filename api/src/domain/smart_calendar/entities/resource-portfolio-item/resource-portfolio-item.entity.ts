import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import type { IResourcePortfolioItem } from './resource-portfolio-item.interface';

@Entity({ name: 'resource_portfolio_item' })
@Index('ix_portfolio_resource_order', ['resource_id', 'sort_order'])
export class ResourcePortfolioItemEntity implements IResourcePortfolioItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'resource_id', type: 'char', length: 36 })
  resource_id!: string;

  @Column({ name: 'before_photo', type: 'longtext' })
  before_photo!: string;

  @Column({ name: 'after_photo', type: 'longtext' })
  after_photo!: string;

  @Column({ name: 'sort_order', type: 'smallint', unsigned: true })
  sort_order!: number;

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
