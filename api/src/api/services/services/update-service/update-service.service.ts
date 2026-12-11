import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull, Not } from 'typeorm';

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
  resourceIdsByService,
} from '../../support/resource-links';
import { ClockService } from '../../../../providers/clock';
import { applyLoyaltyVisits } from '../../support/loyalty-settings';
import { findOwnedService } from '../../support/service-lookup';
import { UpdateServiceApi, UpdateServiceCommand } from './update-service.api';

@Injectable()
export class UpdateServiceService extends UpdateServiceApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clock: ClockService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    serviceId: string,
    command: UpdateServiceCommand,
  ): Promise<ServiceView> {
    return this.dataSource.transaction(async (manager) => {
      const service = await findOwnedService(
        manager,
        actor.businessId,
        serviceId,
      );

      if (command.name !== undefined && command.name !== service.name) {
        const duplicate = await manager.existsBy(ServiceEntity, {
          business_id: actor.businessId,
          name: command.name,
          archived_at: IsNull(),
          id: Not(serviceId),
        });

        if (duplicate) {
          throw new ResourceConflictException(
            ErrorCode.SERVICE_NAME_TAKEN,
            'Ya existe un servicio con ese nombre.',
            { name: command.name },
          );
        }

        service.name = command.name;
      }

      if (command.durationMinutes !== undefined) {
        service.duration_minutes = command.durationMinutes;
      }

      if (command.price !== undefined) {
        service.price = command.price;
      }

      if (command.loyaltyVisits !== undefined) {
        await applyLoyaltyVisits(
          manager,
          service,
          command.loyaltyVisits,
          this.clock.now(),
        );
      }

      const saved = await manager.save(service);

      let resourceIds: string[];

      if (command.resourceIds !== undefined) {
        await assertResourcesBelong(
          manager,
          actor.businessId,
          command.resourceIds,
        );
        resourceIds = await replaceServiceResources(
          manager,
          saved.id,
          command.resourceIds,
        );
      } else {
        resourceIds =
          (await resourceIdsByService(manager, [saved.id])).get(saved.id) ?? [];
      }

      return toServiceView(saved, resourceIds);
    });
  }
}
