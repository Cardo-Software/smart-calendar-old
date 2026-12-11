import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';

import { ServiceEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceConflictException,
} from '../../../common/exceptions';
import { toServiceView, type ServiceView } from '../../dto';
import {
  assertResourcesBelong,
  replaceServiceResources,
} from '../../support/resource-links';
import { ClockService } from '../../../../providers/clock';
import { applyLoyaltyVisits } from '../../support/loyalty-settings';
import { CreateServiceApi, CreateServiceCommand } from './create-service.api';

@Injectable()
export class CreateServiceService extends CreateServiceApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    command: CreateServiceCommand,
  ): Promise<ServiceView> {
    return this.dataSource.transaction(async (manager) => {
      const duplicate = await manager.existsBy(ServiceEntity, {
        business_id: actor.businessId,
        name: command.name,
        archived_at: IsNull(),
      });

      if (duplicate) {
        throw new ResourceConflictException(
          ErrorCode.SERVICE_NAME_TAKEN,
          'Ya existe un servicio con ese nombre.',
          { name: command.name },
        );
      }

      const resourceIds = command.resourceIds ?? [];
      await assertResourcesBelong(manager, actor.businessId, resourceIds);

      const draft = manager.create(ServiceEntity, {
        business_id: actor.businessId,
        name: command.name,
        duration_minutes: command.durationMinutes,
        price: command.price ?? null,
        loyalty_visits: null,
        loyalty_since: null,
        archived_at: null,
      });
      await applyLoyaltyVisits(
        manager,
        draft,
        command.loyaltyVisits ?? null,
        this.clock.now(),
      );
      const service = await manager.save(draft);

      const linked = await replaceServiceResources(
        manager,
        service.id,
        resourceIds,
      );

      return toServiceView(service, linked);
    });
  }
}
