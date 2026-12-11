import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ResourceScheduleEntity } from '../../../../domain/smart_calendar/entities';
import type { RequestActor } from '../../../authentication';
import { toScheduleEntryView, type ScheduleEntryView } from '../../dto';
import { findOwnedResource, loadSchedule } from '../../support/resource-lookup';
import { toValidatedSchedule } from '../../support/schedule-rules';
import {
  ReplaceScheduleApi,
  ReplaceScheduleCommand,
} from './replace-schedule.api';

@Injectable()
export class ReplaceScheduleService extends ReplaceScheduleApi {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async execute(
    actor: RequestActor,
    resourceId: string,
    command: ReplaceScheduleCommand,
  ): Promise<ScheduleEntryView[]> {
    // Se valida antes de abrir la transacción: un horario inválido no debe
    // llegar a tocar la base.
    const entries = toValidatedSchedule(command.entries);

    return this.dataSource.transaction(async (manager) => {
      const resource = await findOwnedResource(
        manager,
        actor.businessId,
        resourceId,
      );

      await manager.delete(ResourceScheduleEntity, {
        resource_id: resource.id,
      });

      if (entries.length > 0) {
        await manager.insert(
          ResourceScheduleEntity,
          entries.map((entry) => ({
            resource_id: resource.id,
            weekday: entry.weekday,
            start_minute: entry.startMinute,
            end_minute: entry.endMinute,
          })),
        );
      }

      return (await loadSchedule(manager, resource.id)).map(
        toScheduleEntryView,
      );
    });
  }
}
