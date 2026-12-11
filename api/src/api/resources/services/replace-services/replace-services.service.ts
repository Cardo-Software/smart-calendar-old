import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull } from 'typeorm';

import {
  ResourceServiceEntity,
  ServiceEntity,
} from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
} from '../../../common/exceptions';
import {
  findOwnedResource,
  loadServiceIds,
} from '../../support/resource-lookup';
import {
  ReplaceResourceServicesApi,
  ReplaceResourceServicesCommand,
} from './replace-services.api';

@Injectable()
export class ReplaceResourceServicesService extends ReplaceResourceServicesApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    resourceId: string,
    command: ReplaceResourceServicesCommand,
  ): Promise<string[]> {
    const serviceIds = [...new Set(command.serviceIds)];

    return this.dataSource.transaction(async (manager) => {
      const resource = await findOwnedResource(
        manager,
        actor.businessId,
        resourceId,
      );

      if (serviceIds.length > 0) {
        const found = await manager.count(ServiceEntity, {
          where: {
            id: In(serviceIds),
            business_id: actor.businessId,
            archived_at: IsNull(),
          },
        });

        if (found !== serviceIds.length) {
          throw new ResourceNotFoundException(
            ErrorCode.SERVICE_NOT_FOUND,
            'Alguno de los servicios indicados no existe.',
            { serviceIds },
          );
        }
      }

      await manager.delete(ResourceServiceEntity, { resource_id: resource.id });

      if (serviceIds.length > 0) {
        await manager.insert(
          ResourceServiceEntity,
          serviceIds.map((serviceId) => ({
            resource_id: resource.id,
            service_id: serviceId,
          })),
        );
      }

      return loadServiceIds(manager, resource.id);
    });
  }
}
