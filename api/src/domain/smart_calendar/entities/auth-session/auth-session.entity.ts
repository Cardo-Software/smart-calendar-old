import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import {
  SESSION_SUBJECT_KINDS,
  type IAuthSession,
  type SessionSubjectKind,
} from './auth-session.interface';

@Entity({ name: 'auth_session' })
@Index('ix_auth_session_subject', ['subject_kind', 'subject_id', 'revoked_at'])
export class AuthSessionEntity implements IAuthSession {
  /** Lo genera quien abre la sesión: viaja en el token antes del INSERT. */
  @PrimaryColumn({ name: 'id', type: 'char', length: 36 })
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'subject_kind', type: 'enum', enum: SESSION_SUBJECT_KINDS })
  subject_kind!: SessionSubjectKind;

  @Column({ name: 'subject_id', type: 'char', length: 36 })
  subject_id!: string;

  @Column({ name: 'token_id', type: 'char', length: 36 })
  token_id!: string;

  @Column({
    name: 'previous_token_id',
    type: 'char',
    length: 36,
    nullable: true,
  })
  previous_token_id!: string | null;

  @Column({
    name: 'rotated_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  rotated_at!: Date | null;

  @Index('ix_auth_session_expires')
  @Column({
    name: 'expires_at',
    type: 'datetime',
    precision: 3,
    transformer: UtcDateTimeTransformer,
  })
  expires_at!: Date;

  @Column({
    name: 'revoked_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
    transformer: UtcDateTimeTransformer,
  })
  revoked_at!: Date | null;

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
