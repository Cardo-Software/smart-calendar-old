import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { UtcDateTimeTransformer } from '../../../common/transformers';
import type { IClientAssistantMessage } from './client-assistant-message.interface';

@Entity({ name: 'client_assistant_message' })
@Index('ix_client_assistant_message_client_period', ['client_id', 'period'])
@Index('ix_client_assistant_message_business', ['business_id'])
export class ClientAssistantMessageEntity implements IClientAssistantMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'business_id', type: 'char', length: 36 })
  business_id!: string;

  @Column({ name: 'client_id', type: 'char', length: 36 })
  client_id!: string;

  @Column({ name: 'period', type: 'char', length: 7 })
  period!: string;

  @Column({ name: 'question', type: 'varchar', length: 500 })
  question!: string;

  @Column({ name: 'reply', type: 'text', nullable: true })
  reply!: string | null;

  @Column({ name: 'proposal', type: 'json', nullable: true })
  proposal!: Record<string, unknown> | null;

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
