import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import {
  ResourceEntity,
  ResourceKind,
} from '../../../../domain/smart_calendar/entities';
import type { AvailabilitySlotView } from '../../../availability';
import type { TableSlotsQueryDto, TableSlotsView } from '../../dto';
import { resolveBusiness } from '../../support/resolve-business';
import { TableAvailabilityReader } from '../../support/table-availability';
import { GetTableSlotsApi } from './get-table-slots.api';

@Injectable()
export class GetTableSlotsService extends GetTableSlotsApi {
  constructor(
    @InjectRepository(ResourceEntity)
    private readonly resources: Repository<ResourceEntity>,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly reader: TableAvailabilityReader,
  ) {
    super();
  }

  async execute(
    slug: string,
    query: TableSlotsQueryDto,
  ): Promise<TableSlotsView> {
    const business = await resolveBusiness(this.businesses, slug);
    const tables = await this.resources.find({
      where: {
        business_id: business.id,
        kind: ResourceKind.TABLE,
        archived_at: IsNull(),
      },
    });

    const availability = await this.reader.read(
      {
        businessId: business.id,
        serviceId: query.serviceId,
        date: query.date,
        partySize: query.partySize,
      },
      tables,
    );

    return {
      date: query.date,
      serviceId: query.serviceId,
      partySize: query.partySize,
      durationMinutes: availability.durationMinutes,
      slots: unionOfSlots([...availability.slotsByTable.values()]),
    };
  }
}

/** Una hora sale una vez aunque esté libre en varias mesas, en orden. */
export function unionOfSlots(
  perTable: readonly AvailabilitySlotView[][],
): AvailabilitySlotView[] {
  const byStart = new Map<string, AvailabilitySlotView>();

  for (const slots of perTable) {
    for (const slot of slots) {
      if (!byStart.has(slot.startTime)) byStart.set(slot.startTime, slot);
    }
  }

  return [...byStart.values()].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );
}
