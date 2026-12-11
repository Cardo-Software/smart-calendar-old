import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ResourceServiceEntity } from '../../../../domain/smart_calendar/entities';
import { ClockService } from '../../../../providers/clock';
import type { RequestActor } from '../../../authentication';
import { findOwnedService } from '../../support/service-lookup';
import { ArchiveServiceApi } from './archive-service.api';

@Injectable()
export class ArchiveServiceService extends ArchiveServiceApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(actor: RequestActor, serviceId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const service = await findOwnedService(
        manager,
        actor.businessId,
        serviceId,
      );

      service.archived_at = this.clock.now();
      await manager.save(service);

      // Un servicio archivado deja de ofrecerse: sin enlaces no aparece en la
      // página pública ni en la disponibilidad.
      await manager.delete(ResourceServiceEntity, { service_id: serviceId });
    });
  }
}
