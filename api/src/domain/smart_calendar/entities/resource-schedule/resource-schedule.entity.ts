import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import type { IResourceSchedule } from './resource-schedule.interface';

@Entity({ name: 'resource_schedule' })
@Index(
  'uq_schedule_resource_weekday_start',
  ['resource_id', 'weekday', 'start_minute'],
  { unique: true },
)
export class ResourceScheduleEntity implements IResourceSchedule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'resource_id', type: 'char', length: 36 })
  resource_id!: string;

  @Column({ name: 'weekday', type: 'tinyint', unsigned: true })
  weekday!: number;

  @Column({ name: 'start_minute', type: 'smallint', unsigned: true })
  start_minute!: number;

  @Column({ name: 'end_minute', type: 'smallint', unsigned: true })
  end_minute!: number;
}
