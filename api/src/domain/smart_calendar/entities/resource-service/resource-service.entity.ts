import { Entity, Index, PrimaryColumn } from 'typeorm';

import type { IResourceService } from './resource-service.interface';

@Entity({ name: 'resource_service' })
@Index('ix_resource_service_service', ['service_id'])
export class ResourceServiceEntity implements IResourceService {
  @PrimaryColumn({ name: 'resource_id', type: 'char', length: 36 })
  resource_id!: string;

  @PrimaryColumn({ name: 'service_id', type: 'char', length: 36 })
  service_id!: string;
}
