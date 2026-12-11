import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import {
  BooleanTinyintTransformer,
  UtcDateTimeTransformer,
} from '../../../common/transformers';
import {
  BOOKING_STATUSES,
  CANCELLED_BY_VALUES,
  type BookingStatus,
  type CancelledBy,
  type IBooking,
} from './booking.interface';

@Entity({ name: 'booking' })
@Index('ix_booking_business_starts', ['business_id', 'starts_at'])
@Index('ix_booking_resource_starts', ['resource_id', 'starts_at'])
@Index('ix_booking_client_starts', ['client_id', 'starts_at'])
@Index('ix_booking_status_starts', ['status', 'starts_at'])
@Index('ix_booking_client_cancelled', [
  'client_id',
  'cancelled_by',
  'cancelled_at',
])
export class BookingEntity implements IBooking {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'resource_id', type: 'char', length: 36 })
  resource_id!: string;

  @Column({ name: 'service_id', type: 'char', length: 36 })
  service_id!: string;

  @Column({ name: 'client_id', type: 'char', length: 36 })
  client_id!: string;

  @Column({
    name: 'starts_at',
    type: 'datetime',
    precision: 0,
    transformer: UtcDateTimeTransformer,
  })
  starts_at!: Date;

  @Column({
    name: 'ends_at',
    type: 'datetime',
    precision: 0,
    transformer: UtcDateTimeTransformer,
  })
  ends_at!: Date;

  @Column({ name: 'status', type: 'enum', enum: BOOKING_STATUSES })
  status!: BookingStatus;

  @Column({
    name: 'party_size',
    type: 'smallint',
    unsigned: true,
    nullable: true,
  })
  party_size!: number | null;

  @Column({ name: 'notes', type: 'varchar', length: 500, nullable: true })
  notes!: string | null;

  @Column({
    name: 'loyalty_reward',
    type: 'tinyint',
    width: 1,
    transformer: BooleanTinyintTransformer,
  })
  loyalty_reward!: boolean;

  @Column({
    name: 'reminder_sent_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  reminder_sent_at!: Date | null;

  @Column({
    name: 'cancelled_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  cancelled_at!: Date | null;

  @Column({
    name: 'cancelled_by',
    type: 'enum',
    enum: CANCELLED_BY_VALUES,
    nullable: true,
  })
  cancelled_by!: CancelledBy | null;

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
