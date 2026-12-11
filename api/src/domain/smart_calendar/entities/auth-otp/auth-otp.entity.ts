import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import {
  SESSION_SUBJECT_KINDS,
  type SessionSubjectKind,
} from '../auth-session/auth-session.interface';
import {
  OTP_PURPOSES,
  type IAuthOtp,
  type OtpPurpose,
} from './auth-otp.interface';

@Entity({ name: 'auth_otp' })
@Index('ix_auth_otp_subject', [
  'subject_kind',
  'subject_id',
  'purpose',
  'consumed_at',
])
export class AuthOtpEntity implements IAuthOtp {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'subject_kind', type: 'enum', enum: SESSION_SUBJECT_KINDS })
  subject_kind!: SessionSubjectKind;

  @Column({ name: 'subject_id', type: 'char', length: 36 })
  subject_id!: string;

  @Column({ name: 'purpose', type: 'enum', enum: OTP_PURPOSES })
  purpose!: OtpPurpose;

  @Column({ name: 'email', type: 'varchar', length: 255 })
  email!: string;

  @Column({ name: 'code_hash', type: 'char', length: 64 })
  code_hash!: string;

  @Column({ name: 'attempts', type: 'tinyint', unsigned: true, default: 0 })
  attempts!: number;

  @Index('ix_auth_otp_expires')
  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 3,
    transformer: UtcDateTimeTransformer,
  })
  expires_at!: Date;

  @Column({
    name: 'consumed_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  consumed_at!: Date | null;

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
