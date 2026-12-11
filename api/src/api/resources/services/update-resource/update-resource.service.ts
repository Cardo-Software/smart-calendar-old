import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { PhotoStorageService } from '../../../../providers/photo-storage';
import type { RequestActor } from '../../../authentication';
import { toResourceView, type ResourceView } from '../../dto';
import { findOwnedResource } from '../../support/resource-lookup';
import { syncTableSchedules } from '../../support/table-hours';
import { NO_PLACEMENT } from '../../support/table-placement';
import { loadZoneRefs, resolveZoneFor } from '../../support/zone-lookup';
import {
  UpdateResourceApi,
  UpdateResourceCommand,
} from './update-resource.api';

@Injectable()
export class UpdateResourceService extends UpdateResourceApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly photos: PhotoStorageService,
  ) {
    super();
  }

  async execute(
    actor: RequestActor,
    resourceId: string,
    command: UpdateResourceCommand,
  ): Promise<ResourceView> {
    const current = await findOwnedResource(
      this.dataSource.manager,
      actor.businessId,
      resourceId,
    );
    const previousPhoto = current.photo;

    // La foto nueva se sube antes de abrir la transacción: no se tiene la
    // base esperando a la red.
    const photo =
      command.photo === undefined
        ? undefined
        : await this.photos.accept(
            command.photo,
            new Set([previousPhoto]),
            actor.businessId,
            'resources',
          );

    const saved = await this.dataSource.transaction(async (manager) => {
      const resource = await findOwnedResource(
        manager,
        actor.businessId,
        resourceId,
      );

      if (command.name !== undefined) resource.name = command.name;
      if (command.description !== undefined)
        resource.description = command.description;
      if (command.capacity !== undefined) resource.capacity = command.capacity;
      if (photo !== undefined) resource.photo = photo;

      const zoneChanged =
        command.zoneId !== undefined && command.zoneId !== resource.zone_id;

      if (zoneChanged) {
        const zone = await resolveZoneFor(
          manager,
          actor.businessId,
          resource.kind,
          command.zoneId ?? null,
        );
        resource.zone_id = zone?.id ?? null;
        // Sus coordenadas eran del plano de la otra zona.
        Object.assign(resource, NO_PLACEMENT);
      }

      const row = await manager.save(resource);

      // Otra zona puede abrir a otra hora: la mesa toma su horario.
      if (zoneChanged) {
        await syncTableSchedules(manager, actor.businessId);
      }

      return row;
    });

    // La vieja se borra sólo cuando la nueva ya quedó guardada.
    if (saved.photo !== previousPhoto) {
      await this.photos.remove([previousPhoto]);
    }

    const zones = await loadZoneRefs(this.dataSource.manager, actor.businessId);

    return toResourceView(
      saved,
      saved.zone_id ? (zones.get(saved.zone_id) ?? null) : null,
    );
  }
}
