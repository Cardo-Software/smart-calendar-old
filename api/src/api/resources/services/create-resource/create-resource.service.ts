import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { GetBusinessByIdAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  BusinessType,
  ResourceEntity,
  ResourceKind,
} from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import {
  ErrorCode,
  ResourceNotFoundException,
  ValidationException,
} from '../../../common/exceptions';
import { toResourceView, type ResourceView } from '../../dto';
import { syncTableSchedules } from '../../support/table-hours';
import { resolveZoneFor } from '../../support/zone-lookup';
import {
  CreateResourceApi,
  CreateResourceCommand,
} from './create-resource.api';

@Injectable()
export class CreateResourceService extends CreateResourceApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    private readonly businesses: GetBusinessByIdAdapterApi,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    command: CreateResourceCommand,
  ): Promise<ResourceView> {
    const business = await this.businesses.execute({ id: actor.businessId });

    if (!business) {
      throw new ResourceNotFoundException(
        ErrorCode.BUSINESS_NOT_FOUND,
        'El negocio no existe.',
      );
    }

    // Un restaurante reserva mesas; el resto, profesionales. El cliente
    // puede forzar otro tipo (una sala en un spa), pero no hace falta.
    const kind =
      command.kind ??
      (business.type === BusinessType.RESTAURANT
        ? ResourceKind.TABLE
        : ResourceKind.STAFF);

    if (kind !== ResourceKind.STAFF && !command.capacity) {
      throw new ValidationException(
        ErrorCode.RESOURCE_CAPACITY_REQUIRED,
        'Indica la capacidad (personas) de la mesa o sala.',
      );
    }

    return this.resources.manager.transaction(async (manager) => {
      const zone = await resolveZoneFor(
        manager,
        actor.businessId,
        kind,
        command.zoneId ?? null,
      );

      const saved = await manager.save(
        manager.create(ResourceEntity, {
          business_id: actor.businessId,
          name: command.name,
          kind,
          description: command.description ?? null,
          zone_id: zone?.id ?? null,
          photo: null,
          capacity:
            kind === ResourceKind.STAFF ? null : (command.capacity ?? null),
          archived_at: null,
        }),
      );

      // Una mesa nueva abre cuando abre su zona o, sin zona, el restaurante.
      if (kind === ResourceKind.TABLE) {
        await syncTableSchedules(manager, actor.businessId);
      }

      return toResourceView(saved, zone);
    });
  }
}
