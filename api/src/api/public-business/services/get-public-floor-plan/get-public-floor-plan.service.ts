import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { GetBusinessBySlugAdapterApi } from '../../../../domain/smart_calendar/adapters/business';
import type { ResourceEntity } from '../../../../domain/smart_calendar/entities';
import {
  toFloorElementView,
  toTablePlacementView,
} from '../../../floor-plans/dto';
import { loadFloorPlans } from '../../../floor-plans/support/load-floor-plans';
import type {
  PublicFloorPlanQueryDto,
  PublicFloorPlanView,
  PublicFloorTableView,
} from '../../dto';
import { resolveBusiness } from '../../support/resolve-business';
import {
  TableAvailabilityReader,
  tableStatusAt,
  type TableAvailability,
} from '../../support/table-availability';
import { GetPublicFloorPlanApi } from './get-public-floor-plan.api';

@Injectable()
export class GetPublicFloorPlanService extends GetPublicFloorPlanApi {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly businesses: GetBusinessBySlugAdapterApi,
    private readonly reader: TableAvailabilityReader,
  ) {
    super();
  }

  async execute(
    slug: string,
    query: PublicFloorPlanQueryDto,
  ): Promise<PublicFloorPlanView> {
    const business = await resolveBusiness(this.businesses, slug);
    const canvases = await loadFloorPlans(this.dataSource.manager, business.id);
    const allTables = canvases.flatMap((canvas) => canvas.tables);

    const availability = await this.reader.read(
      {
        businessId: business.id,
        serviceId: query.serviceId,
        date: query.date,
        partySize: query.partySize,
      },
      allTables,
    );

    const toView = (table: ResourceEntity): PublicFloorTableView =>
      toPublicTable(table, availability, query);

    // El cliente sólo ve los lienzos donde el dueño colocó alguna mesa.
    const plans = canvases
      .map((canvas) => ({
        canvas,
        placed: canvas.tables.filter((table) => table.plan_x !== null),
      }))
      .filter(({ placed }) => placed.length > 0)
      .map(({ canvas, placed }) => ({
        id: canvas.id,
        name: canvas.name,
        cols: canvas.cols,
        rows: canvas.rows,
        tables: placed.map(toView),
        elements: canvas.elements.map(toFloorElementView),
      }));

    const unplaced = allTables
      .filter((table) => table.plan_x === null)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(toView);

    return {
      date: query.date,
      time: query.time,
      serviceId: query.serviceId,
      partySize: query.partySize,
      plans,
      unplaced,
    };
  }
}

function toPublicTable(
  table: ResourceEntity,
  availability: TableAvailability,
  query: PublicFloorPlanQueryDto,
): PublicFloorTableView {
  return {
    id: table.id,
    name: table.name,
    capacity: table.capacity,
    status: tableStatusAt(table, availability, query.partySize, query.time),
    placement: toTablePlacementView(table),
  };
}
